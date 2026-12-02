import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const createApiClient = (userId = 'demo-user') => {
  const client = axios.create({
    baseURL: API_BASE,
    headers: { 'x-user-id': userId },
  });

  return {
    processMeeting: async (audioFile, { title, language, denoise }) => {
      const formData = new FormData();
      formData.append('file', audioFile);
      formData.append('title', title);
      formData.append('language', language);
      formData.append('denoise', String(denoise));
      const { data } = await client.post('/meetings/process', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    },
    listMeetings: async () => {
      const { data } = await client.get('/meetings');
      return data.meetings || [];
    },
    getMeetingDetail: async (id) => {
      const { data } = await client.get(`/meetings/${id}`);
      return data;
    },
    renameSpeaker: async (meetingId, speakerLabel, newName) => {
      const { data } = await client.patch(`/meetings/${meetingId}/speakers`, {
        speaker_label: speakerLabel,
        new_name: newName,
      });
      return data;
    },
    toggleActionItem: async (itemId) => {
      const { data } = await client.patch(`/action-items/${itemId}/toggle`);
      return data;
    },
    askChatbot: async (meetingId, question, history) => {
      const { data } = await client.post('/meetings/chat', {
        meeting_id: meetingId,
        question,
        history,
      });
      return data.answer;
    },
    translateMeeting: async (meetingId, targetLanguage) => {
      const { data } = await client.post('/meetings/translate', {
        meeting_id: meetingId,
        target_language: targetLanguage,
      });
      return data;
    },
    deleteMeeting: async (meetingId) => {
      const { data } = await client.delete(`/meetings/${meetingId}`);
      return data;
    },
    getExportUrl: (meetingId, format) => `${API_BASE}/meetings/${meetingId}/export/${format}`,
    searchKnowledgeBase: async (query) => {
      const { data } = await client.post('/knowledge-base/search', { query });
      return data.results || [];
    },
    listCalendar: async () => {
      const { data } = await client.get('/calendar');
      return data.events || [];
    },
    createCalendarEvent: async (payload) => {
      const { data } = await client.post('/calendar', payload);
      return data;
    },
  };
};
