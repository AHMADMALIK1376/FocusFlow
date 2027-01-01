// A background check that gets no answer must not put the "server unreachable" page over someone's work.
import { notifyAPI, SERVER_TROUBLE_EVENT } from "./api";

test("only a check someone is waiting for reports server trouble", async () => {
  const heard = jest.fn();
  window.addEventListener(SERVER_TROUBLE_EVENT, heard);
  global.fetch = jest.fn().mockRejectedValue(new Error("offline"));
  await expect(notifyAPI.getInbox({ background: true })).rejects.toThrow("offline");
  global.fetch = jest.fn().mockResolvedValue({ status: 503, ok: false, json: async () => ({ error: "asleep" }) });
  await expect(notifyAPI.getInbox({ background: true })).rejects.toThrow("asleep");
  expect(heard).not.toHaveBeenCalled();
  await expect(notifyAPI.getInbox()).rejects.toThrow("asleep");
  expect(heard).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][1]).not.toHaveProperty("background");
  window.removeEventListener(SERVER_TROUBLE_EVENT, heard);
});
