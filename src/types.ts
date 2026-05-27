export interface MeetingSection {
  id: string;
  label: string;
  description: string;
}

export interface SampleTranscript {
  id: string;
  title: string;
  tag: string;
  transcript: string;
  description: string;
}

export interface GenerationSettings {
  language: string;
  sections: string[];
  additionalPrompt: string;
}
