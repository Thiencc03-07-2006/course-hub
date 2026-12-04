import axiosInstance from '../api/axiosInstance';
import type { ApiResponse } from '../types/api.types';
import type { CreateNotePayload, NoteItem, UpdateNotePayload } from '../types/learning.types';

export const noteService = {
  getNotesByCourse: async (courseId: string) => {
    const res = await axiosInstance.get<ApiResponse<NoteItem[]>>(`/notes/course/${courseId}`);
    return res.data;
  },

  createNote: async (payload: CreateNotePayload) => {
    const res = await axiosInstance.post<ApiResponse<NoteItem>>('/notes', payload);
    return res.data;
  },

  updateNote: async (noteId: string, payload: UpdateNotePayload) => {
    const res = await axiosInstance.put<ApiResponse<NoteItem>>(`/notes/${noteId}`, payload);
    return res.data;
  },

  deleteNote: async (noteId: string) => {
    const res = await axiosInstance.delete<ApiResponse<void>>(`/notes/${noteId}`);
    return res.data;
  },
};

