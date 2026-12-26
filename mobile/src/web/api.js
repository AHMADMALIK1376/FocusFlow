// The web's calls that the shared scanner rules use, made through this app's own server code.
import { api, del, post, put } from '@/lib/api';

const crud = (path) => ({
  getAll: () => api(path),
  create: (body) => post(path, body),
  update: (id, body) => put(`${path}/${id}`, body),
  remove: (id) => del(`${path}/${id}`),
});

export const subjectAPI = crud('/subjects');
export const examAPI = crud('/exams');
export const assignmentAPI = crud('/assignments');
export const gradeAPI = crud('/grades');
