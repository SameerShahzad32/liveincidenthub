export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      escalation_packets: {
        Row: {
          example_ticket_ids: string[]
          generated_at: string
          id: string
          incident_id: string
          status: string
          summary_text: string
        }
        ComputedFields: never
        Insert: {
          example_ticket_ids?: string[]
          generated_at?: string
          id?: string
          incident_id: string
          status?: string
          summary_text: string
        }
        Update: {
          example_ticket_ids?: string[]
          generated_at?: string
          id?: string
          incident_id?: string
          status?: string
          summary_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "escalation_packets_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      escalation_votes: {
        Row: {
          id: string
          incident_id: string
          specialist_id: string
          voted_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          incident_id: string
          specialist_id: string
          voted_at?: string
        }
        Update: {
          id?: string
          incident_id?: string
          specialist_id?: string
          voted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "escalation_votes_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "escalation_votes_specialist_id_fkey"
            columns: ["specialist_id"]
            isOneToOne: false
            referencedRelation: "specialists"
            referencedColumns: ["id"]
          },
        ]
      }
      incident_email_drafts: {
        Row: {
          body: string
          created_at: string
          id: string
          incident_id: string
          recipients: string[]
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          incident_id: string
          recipients?: string[]
          subject?: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          incident_id?: string
          recipients?: string[]
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "incident_email_drafts_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      incident_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          incident_id: string
          specialist_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          incident_id: string
          specialist_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          incident_id?: string
          specialist_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "incident_notes_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incident_notes_specialist_id_fkey"
            columns: ["specialist_id"]
            isOneToOne: false
            referencedRelation: "specialists"
            referencedColumns: ["id"]
          },
        ]
      }
      incident_responses: {
        Row: {
          created_at: string
          id: string
          incident_id: string
          is_active: boolean
          suggested_response_text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          incident_id: string
          is_active?: boolean
          suggested_response_text: string
        }
        Update: {
          created_at?: string
          id?: string
          incident_id?: string
          is_active?: boolean
          suggested_response_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "incident_responses_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      incident_severity_changes: {
        Row: {
          created_at: string
          from_severity: string
          id: string
          incident_id: string
          specialist_id: string | null
          to_severity: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_severity: string
          id?: string
          incident_id: string
          specialist_id?: string | null
          to_severity: string
        }
        Update: {
          created_at?: string
          from_severity?: string
          id?: string
          incident_id?: string
          specialist_id?: string | null
          to_severity?: string
        }
        Relationships: [
          {
            foreignKeyName: "incident_severity_changes_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incident_severity_changes_specialist_id_fkey"
            columns: ["specialist_id"]
            isOneToOne: false
            referencedRelation: "specialists"
            referencedColumns: ["id"]
          },
        ]
      }
      incidents: {
        Row: {
          affected_area: string
          category: string
          closed_reason: string | null
          created_at: string
          id: string
          resolved_at: string | null
          severity: string
          severity_locked: boolean
          slack_channel_id: string | null
          slack_message_ts: string | null
          status: string
          ticket_count: number
          title: string
        }
        ComputedFields: never
        Insert: {
          affected_area?: string
          category?: string
          closed_reason?: string | null
          created_at?: string
          id?: string
          resolved_at?: string | null
          severity?: string
          severity_locked?: boolean
          slack_channel_id?: string | null
          slack_message_ts?: string | null
          status?: string
          ticket_count?: number
          title: string
        }
        Update: {
          affected_area?: string
          category?: string
          closed_reason?: string | null
          created_at?: string
          id?: string
          resolved_at?: string | null
          severity?: string
          severity_locked?: boolean
          slack_channel_id?: string | null
          slack_message_ts?: string | null
          status?: string
          ticket_count?: number
          title?: string
        }
        Relationships: []
      }
      linear_ticket_drafts: {
        Row: {
          created_at: string
          description: string
          id: string
          incident_id: string
          likely_cause: string
          linear_created_at: string | null
          linear_issue_id: string | null
          linear_issue_identifier: string | null
          linear_issue_url: string | null
          linear_team_id: string | null
          severity: string
          steps_to_reproduce: string
          title: string
          updated_at: string
          users_impacted_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          incident_id: string
          likely_cause?: string
          linear_created_at?: string | null
          linear_issue_id?: string | null
          linear_issue_identifier?: string | null
          linear_issue_url?: string | null
          linear_team_id?: string | null
          severity?: string
          steps_to_reproduce?: string
          title?: string
          updated_at?: string
          users_impacted_count?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          incident_id?: string
          likely_cause?: string
          linear_created_at?: string | null
          linear_issue_id?: string | null
          linear_issue_identifier?: string | null
          linear_issue_url?: string | null
          linear_team_id?: string | null
          severity?: string
          steps_to_reproduce?: string
          title?: string
          updated_at?: string
          users_impacted_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "linear_ticket_drafts_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
      specialists: {
        Row: {
          avatar_color: string
          created_at: string
          current_shift_region: string
          id: string
          is_online: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          avatar_color?: string
          created_at?: string
          current_shift_region?: string
          id?: string
          is_online?: boolean
          name: string
        }
        Update: {
          avatar_color?: string
          created_at?: string
          current_shift_region?: string
          id?: string
          is_online?: boolean
          name?: string
        }
        Relationships: []
      }
      stream_lock: {
        Row: {
          heartbeat_at: string
          holder: string
          id: string
        }
        ComputedFields: never
        Insert: {
          heartbeat_at?: string
          holder: string
          id: string
        }
        Update: {
          heartbeat_at?: string
          holder?: string
          id?: string
        }
        Relationships: []
      }
      tickets: {
        Row: {
          added_by_specialist_id: string | null
          body_text: string
          category: string
          id: string
          incident_id: string | null
          subject: string
          submitted_at: string
          user_email: string
        }
        ComputedFields: never
        Insert: {
          added_by_specialist_id?: string | null
          body_text: string
          category?: string
          id?: string
          incident_id?: string | null
          subject: string
          submitted_at?: string
          user_email: string
        }
        Update: {
          added_by_specialist_id?: string | null
          body_text?: string
          category?: string
          id?: string
          incident_id?: string | null
          subject?: string
          submitted_at?: string
          user_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_added_by_specialist_id_fkey"
            columns: ["added_by_specialist_id"]
            isOneToOne: false
            referencedRelation: "specialists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
