/* Resume Matcher, extracted types for INCEPTRON. See ORIGIN.md. */
export interface ResumeDiffSummary {
  total_changes: number;
  skills_added: number;
  skills_removed: number;
  descriptions_modified: number;
  certifications_added: number;
  high_risk_changes: number;
}

export interface ResumeFieldDiff {
  field_path: string;
  field_type:
    | 'skill'
    | 'description'
    | 'summary'
    | 'certification'
    | 'experience'
    | 'education'
    | 'project'
    | 'language'
    | 'award';
  change_type: 'added' | 'removed' | 'modified';
  occurrence?: number;
  original_value?: string;
  new_value?: string;
  confidence: 'low' | 'medium' | 'high';
}
