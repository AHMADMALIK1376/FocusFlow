package expo.modules.room

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.ParcelUuid
import java.util.UUID

// The Bluetooth signal of an open room: "this room, opened by this first name". It never says what is shared.
// Phones only listen for it, so the sharer cannot tell who is near.
@SuppressLint("MissingPermission") // the app asks before it calls any of this
internal object Signal {
  data class Heard(val id: String, val name: String, val strength: Int)

  private val SERVICE = ParcelUuid(UUID.fromString("6f1d3c52-8a0e-4b7b-9c55-0f0c4f52a7d1"))
  // A signal has room for 31 bytes, and its address takes 18: 4 are left for the room and 9 for the name.
  private const val ROOM_BYTES = 4
  private const val NAME_BYTES = 9

  fun adapter(context: Context): BluetoothAdapter? = context.getSystemService(BluetoothManager::class.java)?.adapter

  fun send(context: Context, id: String, name: String, callback: AdvertiseCallback): Boolean {
    val advertiser = adapter(context)?.bluetoothLeAdvertiser ?: return false
    val settings = AdvertiseSettings.Builder()
      .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
      .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM)
      .setConnectable(false)
      .build()
    val address = AdvertiseData.Builder().addServiceUuid(SERVICE).build()
    val words = AdvertiseData.Builder().addServiceData(SERVICE, id.hexToBytes() + shorten(name)).build()
    advertiser.startAdvertising(settings, address, words, callback)
    return true
  }

  fun stopSending(context: Context, callback: AdvertiseCallback) {
    adapter(context)?.bluetoothLeAdvertiser?.stopAdvertising(callback)
  }

  // With the app open: fast, and with how strong the signal is.
  fun listen(context: Context, callback: ScanCallback): Boolean {
    val scanner = adapter(context)?.bluetoothLeScanner ?: return false
    scanner.startScan(filters(), ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), callback)
    return true
  }

  fun stopListening(context: Context, callback: ScanCallback) {
    adapter(context)?.bluetoothLeScanner?.stopScan(callback)
  }

  // With the app closed: Android listens and wakes SignalReceiver. 0 is "started", anything else is Android's error.
  // Every match is asked for, not only the first: the first can arrive without the name.
  fun listenClosed(context: Context): Int {
    val scanner = adapter(context)?.bluetoothLeScanner ?: return ScanCallback.SCAN_FAILED_FEATURE_UNSUPPORTED
    scanner.stopScan(wake(context))
    return scanner.startScan(filters(), ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_POWER).build(), wake(context))
  }

  fun stopListeningClosed(context: Context) {
    adapter(context)?.bluetoothLeScanner?.stopScan(wake(context))
  }

  fun read(result: ScanResult): Heard? {
    val bytes = result.scanRecord?.getServiceData(SERVICE) ?: return null
    if (bytes.size < ROOM_BYTES) return null
    val id = bytes.take(ROOM_BYTES).joinToString("") { "%02x".format(it) }
    return Heard(id, String(bytes, ROOM_BYTES, bytes.size - ROOM_BYTES, Charsets.UTF_8), result.rssi)
  }

  private fun filters() = listOf(ScanFilter.Builder().setServiceUuid(SERVICE).build())

  // Android writes what it heard into this intent, so it has to be a changeable one.
  private fun wake(context: Context): PendingIntent {
    val changeable = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
    return PendingIntent.getBroadcast(context, 0, Intent(context, SignalReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or changeable)
  }

  private fun String.hexToBytes() = chunked(2).map { it.toInt(16).toByte() }.toByteArray()

  // Whole letters only: an Urdu letter takes two bytes and must not be cut in half.
  private fun shorten(name: String): ByteArray {
    var end = name.length
    while (name.substring(0, end).toByteArray().size > NAME_BYTES) end = name.offsetByCodePoints(end, -1)
    return name.substring(0, end).toByteArray()
  }
}
