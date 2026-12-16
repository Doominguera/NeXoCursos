import { approvePlan, creditActivity, grade, learning } from '../../services/education/learning.mjs';
import { answers, curriculum } from './curriculum.mjs';

export async function completeCourse({ DB, admin, student, sql }, pass = true) {
  const enrollment = sql.prepare('SELECT id,version_id FROM enrollments WHERE user_id=?').get(student.id);
  await approvePlan(DB, admin.id, enrollment.version_id, curriculum());
  for (const activity of ['a0', 'a1']) await creditActivity(DB, admin.id, enrollment.id, activity, crypto.randomUUID());
  const { exam } = await learning(DB, student.id, enrollment.id);
  if (pass) await grade(DB, student.id, enrollment.id, {
    cycleId: exam.cycleId, ordinal: 1, answers: answers(7)
  });
  return exam.cycleId;
}
