// Things the LMS added after the student connected (not the first import), in the last two days. Read by the "new on
// your LMS" email (notificationScheduler.js) and by the app's alarm for it (GET /api/lms/new).
// Without the LMS tables (migration not run yet) there is simply nothing new.
async function freshFromLms(connection, userId) {
  try {
    const f = await connection.execute(
      `SELECT 'assignment' AS kind, a.assignment_id AS id, a.title, TO_CHAR(a.due_date,'YYYY-MM-DD') AS d, NULL AS t, s.name AS subject_name
         FROM ASSIGNMENTS a
         JOIN LMS_ITEM_MAP m ON m.user_id = a.user_id AND m.kind = 'assign' AND m.local_id = a.assignment_id
         JOIN LMS_CONNECTIONS c ON c.user_id = a.user_id
         LEFT JOIN SUBJECTS s ON s.subject_id = a.subject_id
        WHERE a.user_id = :userId AND COALESCE(a.column_id,'') <> 'col-done'
          AND a.created_at > c.created_at + INTERVAL '1 hour' AND a.created_at > NOW() - INTERVAL '2 days'
       UNION ALL
       SELECT 'quiz' AS kind, e.item_id AS id, e.title, TO_CHAR(e.event_date,'YYYY-MM-DD') AS d, e.event_time AS t, s.name AS subject_name
         FROM EXAMS_DEADLINES e
         JOIN LMS_ITEM_MAP m ON m.user_id = e.user_id AND m.kind = 'quiz' AND m.local_id = e.item_id
         JOIN LMS_CONNECTIONS c ON c.user_id = e.user_id
         LEFT JOIN SUBJECTS s ON s.subject_id = e.subject_id
        WHERE e.user_id = :userId AND COALESCE(e.is_done,0) = 0
          AND e.created_at > c.created_at + INTERVAL '1 hour' AND e.created_at > NOW() - INTERVAL '2 days'`,
      { userId }
    );
    return f.rows.map((r) => ({ id: r.ID, kind: r.KIND, title: r.TITLE, date: r.D, time: r.T, subjectName: r.SUBJECT_NAME }));
  } catch (err) {
    if (!err || err.code !== '42P01') throw err;
    return [];
  }
}

module.exports = { freshFromLms };
