import { reducer, EMPTY_STATE, makeId, cardsByColumn, moveCard } from './kanbanLogic';

describe('kanbanLogic', () => {
  describe('makeId', () => {
    it('returns unique strings', () => {
      const ids = new Set(Array.from({ length: 50 }).map(() => makeId()));
      expect(ids.size).toBe(50);
    });
  });

  describe('EMPTY_STATE', () => {
    it('has 3 default columns', () => {
      expect(EMPTY_STATE.columns).toHaveLength(3);
      expect(EMPTY_STATE.columns[0].id).toBe('col-todo');
    });
    it('has empty cards', () => {
      expect(EMPTY_STATE.cards).toHaveLength(0);
    });
  });

  describe('reducer ADD_CARD', () => {
    it('adds a card to a column', () => {
      const next = reducer(EMPTY_STATE, { type: 'ADD_CARD', payload: { columnId: 'col-todo', title: 'Task 1' } });
      expect(next.cards).toHaveLength(1);
      expect(next.cards[0].columnId).toBe('col-todo');
    });
    it('does not mutate EMPTY_STATE', () => {
      reducer(EMPTY_STATE, { type: 'ADD_CARD', payload: { columnId: 'col-todo', title: 'T' } });
      expect(EMPTY_STATE.cards).toHaveLength(0);
    });
  });

  describe('reducer REMOVE_CARD', () => {
    it('removes a card', () => {
      const s1 = reducer(EMPTY_STATE, { type: 'ADD_CARD', payload: { columnId: 'col-todo', title: 'T' } });
      const id = s1.cards[0].id;
      const s2 = reducer(s1, { type: 'REMOVE_CARD', payload: { id } });
      expect(s2.cards).toHaveLength(0);
    });
  });

  describe('cardsByColumn', () => {
    it('returns cards for a column sorted by order', () => {
      let s = reducer(EMPTY_STATE, { type: 'ADD_CARD', payload: { columnId: 'col-todo', title: 'A' } });
      s = reducer(s, { type: 'ADD_CARD', payload: { columnId: 'col-todo', title: 'B' } });
      s = reducer(s, { type: 'ADD_CARD', payload: { columnId: 'col-doing', title: 'C' } });
      const todoCards = cardsByColumn(s, 'col-todo');
      expect(todoCards).toHaveLength(2);
    });
    it('returns empty for empty column', () => {
      expect(cardsByColumn(EMPTY_STATE, 'col-todo')).toHaveLength(0);
    });
  });

  describe('moveCard', () => {
    it('moves a card between columns', () => {
      let s = reducer(EMPTY_STATE, { type: 'ADD_CARD', payload: { columnId: 'col-todo', title: 'T' } });
      const id = s.cards[0].id;
      s = moveCard(s, id, 'col-doing', 0);
      const doingCards = cardsByColumn(s, 'col-doing');
      expect(doingCards).toHaveLength(1);
      expect(doingCards[0].id).toBe(id);
      expect(cardsByColumn(s, 'col-todo')).toHaveLength(0);
    });
    it('is a no-op for non-existent id', () => {
      const next = moveCard(EMPTY_STATE, 'nonexistent', 'col-doing', 0);
      expect(next).toBe(EMPTY_STATE);
    });
  });

  describe('HYDRATE', () => {
    it('replaces state', () => {
      const payload = { columns: [], cards: [] };
      expect(reducer(EMPTY_STATE, { type: 'HYDRATE', payload })).toBe(payload);
    });
  });

  describe('unknown action', () => {
    it('returns state unchanged', () => {
      expect(reducer(EMPTY_STATE, { type: 'UNKNOWN' })).toBe(EMPTY_STATE);
    });
  });
});

describe("dropTarget", () => {
  const { dropTarget } = require("./kanbanLogic");
  const st = {
    columns: [{ id: "col-todo" }, { id: "col-doing" }, { id: "col-done" }],
    cards: [
      { id: "a", columnId: "col-todo", order: 0 }, { id: "b", columnId: "col-todo", order: 1 },
      { id: "c", columnId: "col-done", order: 0 },
    ],
  };
  test("on a card: that card's column and place", () => {
    expect(dropTarget(st, "a", "c")).toEqual({ columnId: "col-done", index: 0 });
    expect(dropTarget(st, "a", "b")).toEqual({ columnId: "col-todo", index: 1 });
  });
  test("on an empty column: first and only; on a column with cards: last", () => {
    expect(dropTarget(st, "a", "col-doing")).toEqual({ columnId: "col-doing", index: 0 });
    expect(dropTarget(st, "a", "col-done")).toEqual({ columnId: "col-done", index: 1 });
    expect(dropTarget(st, "a", "col-todo")).toEqual({ columnId: "col-todo", index: 1 }); // its own column, to the end
  });
  test("nothing to do on itself, on nothing, or on something unknown", () => {
    expect(dropTarget(st, "a", "a")).toBeNull();
    expect(dropTarget(st, "a", null)).toBeNull();
    expect(dropTarget(st, "a", "zzz")).toBeNull();
  });
});
