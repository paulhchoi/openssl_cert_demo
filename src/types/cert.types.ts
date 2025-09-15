export interface GenerateOptions {
  name: string;
  days?: number;
  subject: {
    cn: string;
    ou?: string;
    o?: string;
    l?: string;
    st?: string;
    c?: string;
  };
}
