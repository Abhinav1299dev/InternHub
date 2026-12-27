import { many } from '../config/db.js';

/** Students in the shape the matcher needs. */
export const studentsForMatching = (where, params) =>
  many(`select s.user_id, u.full_name, s.cgpa, s.preferred_mode, s.preferred_city, s.grad_year, s.headline, d.name as department,
               concat_ws(' ', s.headline, s.bio, r.extracted_text) as text,
               coalesce((select json_agg(k.name order by k.name) from student_skills x join skills k on k.id = x.skill_id
                          where x.student_id = s.user_id), '[]') as skills
          from students s
          join users u on u.id = s.user_id
          join departments d on d.id = s.department_id
          left join resumes r on r.student_id = s.user_id
         where ${where}`, params);
