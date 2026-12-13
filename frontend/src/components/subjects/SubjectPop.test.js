import { popBeside } from "./SubjectPop";

test("beside the class on a wide screen, right when it fits, else left", () => {
  expect(popBeside({ left: 100, right: 300, top: 200, bottom: 260 }, 1440, 900)).toEqual({ left: 312, top: 200, width: 300 });
  expect(popBeside({ left: 1100, right: 1300, top: 200, bottom: 260 }, 1440, 900)).toEqual({ left: 788, top: 200, width: 300 });
});

test("on a phone it goes under the class, or over it near the bottom, never on top of it", () => {
  const below = popBeside({ left: 24, right: 366, top: 200, bottom: 280 }, 390, 844);
  expect(below).toEqual({ left: 24, top: 288, width: 300 });
  const above = popBeside({ left: 24, right: 366, top: 700, bottom: 780 }, 390, 844);
  expect(above).toEqual({ left: 24, bottom: 152, width: 300 });
  const tiny = popBeside({ left: 12, right: 308, top: 100, bottom: 160 }, 320, 640);
  expect(tiny.width).toBe(300); // capped at 300, which still fits 320 - 16
  expect(tiny.left + tiny.width).toBeLessThanOrEqual(312);
});
