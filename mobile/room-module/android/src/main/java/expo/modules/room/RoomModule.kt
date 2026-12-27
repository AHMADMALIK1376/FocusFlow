package expo.modules.room

import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.content.Context
import android.location.LocationManager
import android.net.wifi.WifiManager
import android.os.Build
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.AdvertisingOptions
import com.google.android.gms.nearby.connection.BandwidthInfo
import com.google.android.gms.nearby.connection.ConnectionInfo
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback
import com.google.android.gms.nearby.connection.ConnectionResolution
import com.google.android.gms.nearby.connection.ConnectionsClient
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo
import com.google.android.gms.nearby.connection.DiscoveryOptions
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback
import com.google.android.gms.nearby.connection.Payload
import com.google.android.gms.nearby.connection.PayloadCallback
import com.google.android.gms.nearby.connection.PayloadTransferUpdate
import com.google.android.gms.nearby.connection.Strategy
import com.google.android.gms.tasks.Task
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.security.SecureRandom
import java.util.concurrent.ConcurrentHashMap

// Phones talking to each other with no internet. This side only connects and carries: who may come in
// (the code) and what is sent is decided in src/lib/room.js.
class RoomModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val client: ConnectionsClient by lazy { Nearby.getConnectionsClient(context) }
  private val serviceId: String
    get() = "${context.packageName}.room"

  private val wanted = ConcurrentHashMap.newKeySet<String>() // who we asked for a file
  private val files = ConcurrentHashMap<Long, Payload>() // coming in
  private val sending = ConcurrentHashMap<Long, String>() // going out, to whom
  private val told = ConcurrentHashMap<Long, Long>() // when the app last heard about each file
  private var signal: AdvertiseCallback? = null
  private var ears: ScanCallback? = null

  override fun definition() = ModuleDefinition {
    Name("Room")
    Events("onRoom", "onPeer", "onText", "onFile")

    AsyncFunction("status") {
      val adapter = Signal.adapter(context)
      val on = adapter?.isEnabled == true
      mapOf(
        "bluetooth" to on,
        "wifi" to (context.applicationContext.getSystemService(WifiManager::class.java)?.isWifiEnabled == true),
        "canSignal" to (on && adapter?.isMultipleAdvertisementSupported == true),
        "google" to (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context) == ConnectionResult.SUCCESS),
        // Android 12 and older find nothing while the phone's location is off.
        "location" to (Build.VERSION.SDK_INT > Build.VERSION_CODES.S_V2 || locationOn())
      )
    }

    // The name of a room and its six digits. Not Math.random, which can be guessed.
    Function("newRoomId") { ByteArray(4).also(SecureRandom()::nextBytes).joinToString("") { "%02x".format(it) } }
    Function("newCode") { SecureRandom().nextInt(1_000_000).toString().padStart(6, '0') }

    AsyncFunction("open") { id: String, name: String, promise: Promise ->
      client.startAdvertising("$id|$name", serviceId, life, AdvertisingOptions.Builder().setStrategy(Strategy.P2P_STAR).build()).tell(promise)
    }

    // 0 when the signal is on, otherwise Android's error number. -1: this phone cannot send one.
    AsyncFunction("startSignal") { id: String, name: String, promise: Promise ->
      stopSignal()
      val callback = object : AdvertiseCallback() {
        override fun onStartSuccess(settings: AdvertiseSettings) = promise.resolve(0)
        override fun onStartFailure(error: Int) = promise.resolve(error)
      }
      signal = callback
      if (!Signal.send(context, id, name, callback)) promise.resolve(-1)
    }

    AsyncFunction("look") { promise: Promise ->
      stopEars()
      val callback = object : ScanCallback() {
        override fun onScanResult(type: Int, result: ScanResult) {
          Signal.read(result)?.let { sendEvent("onRoom", mapOf("id" to it.id, "name" to it.name, "strength" to it.strength)) }
        }

        // Android refuses a phone that starts listening too often. The app has to know, or it looks like "no signal".
        override fun onScanFailed(error: Int) = sendEvent("onRoom", mapOf("deaf" to error))
      }
      if (Signal.listen(context, callback)) ears = callback else sendEvent("onRoom", mapOf("deaf" to -1))
      client.startDiscovery(serviceId, finder, DiscoveryOptions.Builder().setStrategy(Strategy.P2P_STAR).build()).tell(promise)
    }

    AsyncFunction("stopLooking") {
      stopEars()
      client.stopDiscovery()
    }

    AsyncFunction("join") { endpoint: String, name: String, promise: Promise ->
      client.requestConnection(name, endpoint, life).tell(promise)
    }

    AsyncFunction("say") { endpoint: String, text: String, promise: Promise ->
      client.sendPayload(endpoint, Payload.fromBytes(text.toByteArray())).tell(promise)
    }

    // Call before asking for a file. A file nobody asked for is refused.
    AsyncFunction("want") { endpoint: String ->
      wanted.add(endpoint)
      Unit
    }

    // A made-up file of this many MB, to measure how fast it goes.
    AsyncFunction("sendTestFile") { endpoint: String, megabytes: Int, promise: Promise ->
      val payload = Payload.fromFile(ParcelFileDescriptor.open(testFile(megabytes), ParcelFileDescriptor.MODE_READ_ONLY))
      sending[payload.id] = endpoint
      client.sendPayload(endpoint, payload).tell(promise)
    }

    AsyncFunction("drop") { endpoint: String -> client.disconnectFromEndpoint(endpoint) }

    AsyncFunction("close") { close() }

    // "Receive nearby": hear rooms with the app closed. link + the room is what a tap opens.
    AsyncFunction("receive") { on: Boolean, link: String ->
      if (on) {
        Rooms.setLink(context, link)
        Signal.listenClosed(context)
      } else {
        Signal.stopListeningClosed(context)
        0
      }
    }

    AsyncFunction("heard") { Rooms.heard(context) }
    AsyncFunction("setPlace") { place: String -> Rooms.setPlace(context, place) }
    AsyncFunction("forgetHeard") { Rooms.forget(context) }

    OnDestroy { runCatching { close() } }
  }

  private val finder = object : EndpointDiscoveryCallback() {
    override fun onEndpointFound(endpoint: String, info: DiscoveredEndpointInfo) {
      val (id, name) = info.endpointName.split("|", limit = 2).takeIf { it.size == 2 } ?: return
      sendEvent("onRoom", mapOf("id" to id, "name" to name, "endpoint" to endpoint))
    }

    override fun onEndpointLost(endpoint: String) = sendEvent("onRoom", mapOf("lost" to endpoint))
  }

  private val life = object : ConnectionLifecycleCallback() {
    // The line is private from here on. Nothing is sent over it before the code is right.
    override fun onConnectionInitiated(endpoint: String, info: ConnectionInfo) {
      client.acceptConnection(endpoint, mail)
      peer(endpoint, "coming", "name" to info.endpointName)
    }

    override fun onConnectionResult(endpoint: String, result: ConnectionResolution) =
      if (result.status.isSuccess) peer(endpoint, "here") else peer(endpoint, "failed", "error" to result.status.statusCode)

    override fun onDisconnected(endpoint: String) = peer(endpoint, "gone")

    // 1 is Bluetooth speed, 3 is direct Wi-Fi speed.
    override fun onBandwidthChanged(endpoint: String, info: BandwidthInfo) = peer(endpoint, "speed", "quality" to info.quality)
  }

  private val mail = object : PayloadCallback() {
    override fun onPayloadReceived(endpoint: String, payload: Payload) {
      if (payload.type == Payload.Type.FILE) {
        if (wanted.remove(endpoint)) files[payload.id] = payload
        else {
          client.cancelPayload(payload.id)
          discard(payload)
        }
      } else payload.asBytes()?.let { sendEvent("onText", mapOf("endpoint" to endpoint, "text" to String(it))) }
    }

    override fun onPayloadTransferUpdate(endpoint: String, update: PayloadTransferUpdate) {
      val id = update.payloadId
      val incoming = files.containsKey(id)
      if (!incoming && !sending.containsKey(id)) return // a short message
      val going = update.status == PayloadTransferUpdate.Status.IN_PROGRESS
      val now = SystemClock.elapsedRealtime()
      if (going && now - (told[id] ?: 0) < 250) return
      told[id] = now
      sendEvent(
        "onFile",
        mapOf(
          "endpoint" to endpoint, "id" to id.toString(), "incoming" to incoming,
          "state" to if (going) "going" else if (update.status == PayloadTransferUpdate.Status.SUCCESS) "done" else "failed",
          "bytes" to update.bytesTransferred.toDouble(), "total" to update.totalBytes.toDouble()
        )
      )
      if (going) return
      told.remove(id)
      sending.remove(id)
      // It was only a test: the copy does not stay in the phone's downloads.
      files.remove(id)?.let(::discard)
    }
  }

  private fun discard(payload: Payload) {
    payload.asFile()?.asUri()?.let { uri -> runCatching { context.contentResolver.delete(uri, null, null) } }
  }

  private fun peer(endpoint: String, state: String, vararg more: Pair<String, Any>) =
    sendEvent("onPeer", mapOf("endpoint" to endpoint, "state" to state, *more))

  private fun Task<Void>.tell(promise: Promise) {
    addOnSuccessListener { promise.resolve(null) }
    addOnFailureListener { promise.reject("ERR_ROOM", (it as? ApiException)?.let { e -> "${e.statusCode} ${e.status.statusMessage ?: ""}".trim() } ?: it.message, it) }
  }

  @Synchronized
  private fun testFile(megabytes: Int): File {
    val file = File(context.cacheDir, "room-test-$megabytes")
    val size = megabytes * 1024L * 1024L
    if (file.length() == size) return file
    val block = ByteArray(1024 * 1024).also(SecureRandom()::nextBytes)
    file.outputStream().use { out -> repeat(megabytes) { out.write(block) } }
    return file
  }

  private fun locationOn(): Boolean {
    val manager = context.getSystemService(LocationManager::class.java) ?: return false
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) manager.isLocationEnabled else manager.getProviders(true).any { it != LocationManager.PASSIVE_PROVIDER }
  }

  private fun stopSignal() {
    signal?.let { Signal.stopSending(context, it) }
    signal = null
  }

  private fun stopEars() {
    ears?.let { Signal.stopListening(context, it) }
    ears = null
  }

  private fun close() {
    stopSignal()
    stopEars()
    client.stopAdvertising()
    client.stopDiscovery()
    client.stopAllEndpoints()
    files.values.forEach(::discard)
    files.clear()
    wanted.clear()
    sending.clear()
    told.clear()
  }
}
