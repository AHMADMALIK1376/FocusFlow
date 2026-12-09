import { useState, useEffect, useCallback } from "react";
import { subjectAttendanceAPI } from "../../services/api";

const EMPTY = { records: [], summary: { percentage: null, present: 0, absent: 0, late: 0, total: 0 } };

// One subject's attendance records and summary, with mark and remove. The subject page holds it
// so the header's at-a-glance numbers and the attendance card read the same data.
export function useSubjectAttendance(subjectId) {
  const [data, setData] = useState(EMPTY);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setData((await subjectAttendanceAPI.getForSubject(subjectId)) || EMPTY);
    } catch {
      /* leave previous data */
    } finally {
      setLoading(false);
    }
  }, [subjectId]);
  useEffect(() => { refresh(); }, [refresh]);

  const mark = async (date, status) => { await subjectAttendanceAPI.mark(subjectId, { date, status }); await refresh(); };
  const remove = async (id) => { await subjectAttendanceAPI.removeRecord(id); await refresh(); };

  return { records: data.records || [], summary: data.summary || EMPTY.summary, loading, refresh, mark, remove };
}
