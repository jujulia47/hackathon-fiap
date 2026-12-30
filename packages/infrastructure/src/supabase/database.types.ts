
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "alerts": {
                  Row: {
                    "child_id": string | null,"created_at": string,"delivery": Database["public"]['Enums']["alert_delivery"],"family_id": string,"id": string,"kind": Database["public"]['Enums']["alert_kind"],"occurrence_id": string | null,"payload": NonNullable<Json>,"read_by": (string)[],"task_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id"?: string | null,"created_at"?: string,"delivery": Database["public"]['Enums']["alert_delivery"],"family_id": string,"id"?: string,"kind": Database["public"]['Enums']["alert_kind"],"occurrence_id"?: string | null,"payload"?: NonNullable<Json>,"read_by"?: (string)[],"task_id"?: string | null
                  }
                  Update: {
                    "child_id"?: string | null,"created_at"?: string,"delivery"?: Database["public"]['Enums']["alert_delivery"],"family_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["alert_kind"],"occurrence_id"?: string | null,"payload"?: NonNullable<Json>,"read_by"?: (string)[],"task_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "alerts_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alerts_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alerts_occurrence_id_fkey"
      columns: ["occurrence_id"]
isOneToOne: false
      referencedRelation: "occurrences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "alerts_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "acting_guardian_id": string | null,"action": string,"actor_id": string | null,"after": Json | null,"before": Json | null,"created_at": string,"entity": string,"entity_id": string,"family_id": string,"id": string,"seq": number,"undone_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "acting_guardian_id"?: string | null,"action": string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"entity": string,"entity_id": string,"family_id": string,"id"?: string,"seq"?: never,"undone_by"?: string | null
                  }
                  Update: {
                    "acting_guardian_id"?: string | null,"action"?: string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"entity"?: string,"entity_id"?: string,"family_id"?: string,"id"?: string,"seq"?: never,"undone_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_acting_guardian_id_fkey"
      columns: ["acting_guardian_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_log_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_log_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_log_undone_by_fkey"
      columns: ["undone_by"]
isOneToOne: false
      referencedRelation: "audit_log"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log_reads": {
                  Row: {
                    "audit_id": string,"profile_id": string,"read_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audit_id": string,"profile_id": string,"read_at"?: string
                  }
                  Update: {
                    "audit_id"?: string,"profile_id"?: string,"read_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_reads_audit_id_fkey"
      columns: ["audit_id"]
isOneToOne: false
      referencedRelation: "audit_log"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_log_reads_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"badges": {
                  Row: {
                    "child_id": string,"created_at": string,"earned_at": string,"id": string,"skill_id": string | null,"type": Database["public"]['Enums']["badge_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"created_at"?: string,"earned_at"?: string,"id"?: string,"skill_id"?: string | null,"type": Database["public"]['Enums']["badge_type"]
                  }
                  Update: {
                    "child_id"?: string,"created_at"?: string,"earned_at"?: string,"id"?: string,"skill_id"?: string | null,"type"?: Database["public"]['Enums']["badge_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "badges_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "badges_skill_id_fkey"
      columns: ["skill_id"]
isOneToOne: false
      referencedRelation: "skills"
      referencedColumns: ["id"]
    }
                  ]
                },"child_details": {
                  Row: {
                    "auto_release_confirmation": boolean,"birth_month": string,"failed_attempts": number,"locked_until": string | null,"mode": Database["public"]['Enums']["child_mode"],"pin_hash": string | null,"pin_version": number,"profile_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_release_confirmation"?: boolean,"birth_month": string,"failed_attempts"?: number,"locked_until"?: string | null,"mode": Database["public"]['Enums']["child_mode"],"pin_hash"?: string | null,"pin_version"?: number,"profile_id": string
                  }
                  Update: {
                    "auto_release_confirmation"?: boolean,"birth_month"?: string,"failed_attempts"?: number,"locked_until"?: string | null,"mode"?: Database["public"]['Enums']["child_mode"],"pin_hash"?: string | null,"pin_version"?: number,"profile_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "child_details_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"child_skills": {
                  Row: {
                    "active": boolean,"child_id": string,"created_at": string,"level": Database["public"]['Enums']["skill_level"],"level_changed_at": string | null,"skill_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"child_id": string,"created_at"?: string,"level"?: Database["public"]['Enums']["skill_level"],"level_changed_at"?: string | null,"skill_id": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"child_id"?: string,"created_at"?: string,"level"?: Database["public"]['Enums']["skill_level"],"level_changed_at"?: string | null,"skill_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "child_skills_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "child_skills_skill_id_fkey"
      columns: ["skill_id"]
isOneToOne: false
      referencedRelation: "skills"
      referencedColumns: ["id"]
    }
                  ]
                },"choice_group_days": {
                  Row: {
                    "child_id": string,"child_order": (string)[] | null,"chosen_at": string | null,"chosen_occurrence_id": string | null,"closed_at": string | null,"created_at": string,"day": string,"family_id": string,"group_id": string,"id": string,"ordered_at": string | null,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"child_order"?: (string)[] | null,"chosen_at"?: string | null,"chosen_occurrence_id"?: string | null,"closed_at"?: string | null,"created_at"?: string,"day": string,"family_id": string,"group_id": string,"id"?: string,"ordered_at"?: string | null,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "child_id"?: string,"child_order"?: (string)[] | null,"chosen_at"?: string | null,"chosen_occurrence_id"?: string | null,"closed_at"?: string | null,"created_at"?: string,"day"?: string,"family_id"?: string,"group_id"?: string,"id"?: string,"ordered_at"?: string | null,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "choice_group_days_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "choice_group_days_chosen_occurrence_id_fkey"
      columns: ["chosen_occurrence_id"]
isOneToOne: false
      referencedRelation: "occurrences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "choice_group_days_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "choice_group_days_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "choice_groups"
      referencedColumns: ["id"]
    }
                  ]
                },"choice_groups": {
                  Row: {
                    "child_id": string,"created_at": string,"days_of_week": (number)[] | null,"family_id": string,"id": string,"kind": Database["public"]['Enums']["choice_group_kind"],"status": Database["public"]['Enums']["task_status"],"time_of_day": string | null,"title": string,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"created_at"?: string,"days_of_week"?: (number)[] | null,"family_id": string,"id"?: string,"kind": Database["public"]['Enums']["choice_group_kind"],"status"?: Database["public"]['Enums']["task_status"],"time_of_day"?: string | null,"title": string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "child_id"?: string,"created_at"?: string,"days_of_week"?: (number)[] | null,"family_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["choice_group_kind"],"status"?: Database["public"]['Enums']["task_status"],"time_of_day"?: string | null,"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "choice_groups_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "choice_groups_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "choice_groups_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"devices": {
                  Row: {
                    "auth_user_id": string | null,"child_id": string,"id": string,"last_seen_at": string,"paired_at": string,"platform": Database["public"]['Enums']["device_platform"],"revoked_at": string | null,"revoked_reason": Database["public"]['Enums']["device_revoked_reason"] | null,"device_json": Json | null,"device_snapshot": Json | null
                  }
                  ComputedFields: "device_json" | "device_snapshot"
                  Insert: {
                    "auth_user_id"?: string | null,"child_id": string,"id"?: string,"last_seen_at"?: string,"paired_at"?: string,"platform": Database["public"]['Enums']["device_platform"],"revoked_at"?: string | null,"revoked_reason"?: Database["public"]['Enums']["device_revoked_reason"] | null
                  }
                  Update: {
                    "auth_user_id"?: string | null,"child_id"?: string,"id"?: string,"last_seen_at"?: string,"paired_at"?: string,"platform"?: Database["public"]['Enums']["device_platform"],"revoked_at"?: string | null,"revoked_reason"?: Database["public"]['Enums']["device_revoked_reason"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "devices_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"families": {
                  Row: {
                    "created_at": string,"id": string,"is_demo": boolean,"name": string,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_demo"?: boolean,"name": string,"timezone"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_demo"?: boolean,"name"?: string,"timezone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"footprints": {
                  Row: {
                    "child_id": string,"created_at": string,"family_id": string,"id": string,"mark": Database["public"]['Enums']["occurrence_mark"] | null,"occurrence_id": string,"removed_at": string | null,"skill_id": string,"updated_at": string,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "child_id": string,"created_at"?: string,"family_id": string,"id"?: string,"mark"?: Database["public"]['Enums']["occurrence_mark"] | null,"occurrence_id": string,"removed_at"?: string | null,"skill_id": string,"updated_at"?: string,"weight": number
                  }
                  Update: {
                    "child_id"?: string,"created_at"?: string,"family_id"?: string,"id"?: string,"mark"?: Database["public"]['Enums']["occurrence_mark"] | null,"occurrence_id"?: string,"removed_at"?: string | null,"skill_id"?: string,"updated_at"?: string,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "footprints_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "footprints_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "footprints_occurrence_id_fkey"
      columns: ["occurrence_id"]
isOneToOne: false
      referencedRelation: "occurrences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "footprints_skill_id_fkey"
      columns: ["skill_id"]
isOneToOne: false
      referencedRelation: "skills"
      referencedColumns: ["id"]
    }
                  ]
                },"help_requests": {
                  Row: {
                    "attended_at": string | null,"attended_by": string | null,"created_at": string,"id": string,"occurrence_id": string,"step_position": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attended_at"?: string | null,"attended_by"?: string | null,"created_at"?: string,"id"?: string,"occurrence_id": string,"step_position"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "attended_at"?: string | null,"attended_by"?: string | null,"created_at"?: string,"id"?: string,"occurrence_id"?: string,"step_position"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "help_requests_attended_by_fkey"
      columns: ["attended_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "help_requests_occurrence_id_fkey"
      columns: ["occurrence_id"]
isOneToOne: false
      referencedRelation: "occurrences"
      referencedColumns: ["id"]
    }
                  ]
                },"invite_attempts": {
                  Row: {
                    "attempted_at": string,"id": string,"succeeded": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempted_at"?: string,"id"?: string,"succeeded": boolean,"user_id": string
                  }
                  Update: {
                    "attempted_at"?: string,"id"?: string,"succeeded"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"invites": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"canceled_at": string | null,"canceled_by": string | null,"code_hash": string,"created_at": string,"created_by": string,"expires_at": string,"family_id": string,"id": string,"invited_name": string,"invite_snapshot": Json | null
                  }
                  ComputedFields: "invite_snapshot"
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"canceled_at"?: string | null,"canceled_by"?: string | null,"code_hash": string,"created_at"?: string,"created_by": string,"expires_at": string,"family_id": string,"id"?: string,"invited_name": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"canceled_at"?: string | null,"canceled_by"?: string | null,"code_hash"?: string,"created_at"?: string,"created_by"?: string,"expires_at"?: string,"family_id"?: string,"id"?: string,"invited_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_accepted_by_fkey"
      columns: ["accepted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_canceled_by_fkey"
      columns: ["canceled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    }
                  ]
                },"ledger_entries": {
                  Row: {
                    "amount": number,"author_id": string | null,"child_id": string,"created_at": string,"family_id": string,"id": string,"idempotency_key": string,"kind": Database["public"]['Enums']["ledger_kind"],"occurrence_cycle": number | null,"occurrence_id": string | null,"reason": string | null,"reverses_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"author_id"?: string | null,"child_id": string,"created_at"?: string,"family_id": string,"id"?: string,"idempotency_key": string,"kind": Database["public"]['Enums']["ledger_kind"],"occurrence_cycle"?: number | null,"occurrence_id"?: string | null,"reason"?: string | null,"reverses_id"?: string | null
                  }
                  Update: {
                    "amount"?: number,"author_id"?: string | null,"child_id"?: string,"created_at"?: string,"family_id"?: string,"id"?: string,"idempotency_key"?: string,"kind"?: Database["public"]['Enums']["ledger_kind"],"occurrence_cycle"?: number | null,"occurrence_id"?: string | null,"reason"?: string | null,"reverses_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ledger_entries_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_entries_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_entries_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_entries_occurrence_id_fkey"
      columns: ["occurrence_id"]
isOneToOne: false
      referencedRelation: "occurrences"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_entries_reverses_id_fkey"
      columns: ["reverses_id"]
isOneToOne: false
      referencedRelation: "ledger_entries"
      referencedColumns: ["id"]
    }
                  ]
                },"occurrences": {
                  Row: {
                    "approved_at": string | null,"approved_by": string | null,"awaiting_confirmation_since": string | null,"canceled_reason": string | null,"child_id": string,"child_postpone_count": number,"completed_step_positions": (number)[],"correction_count": number,"created_at": string,"crystals": number,"day": string,"done_at": string | null,"family_id": string,"id": string,"mark": Database["public"]['Enums']["occurrence_mark"] | null,"missed_choice": boolean,"needs_confirmation": boolean,"paused_at": string | null,"postpone_count": number,"reminders_sent": number,"review_started_on": string | null,"revision_count": number,"revision_note": string | null,"scheduled_at": string,"status": Database["public"]['Enums']["occurrence_status"],"task_id": string,"updated_at": string,"version": number,"occurrence_mark_for": Database["public"]['Enums']["occurrence_mark"] | null
                  }
                  ComputedFields: "occurrence_mark_for"
                  Insert: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"awaiting_confirmation_since"?: string | null,"canceled_reason"?: string | null,"child_id": string,"child_postpone_count"?: number,"completed_step_positions"?: (number)[],"correction_count"?: number,"created_at"?: string,"crystals": number,"day": string,"done_at"?: string | null,"family_id": string,"id"?: string,"mark"?: Database["public"]['Enums']["occurrence_mark"] | null,"missed_choice"?: boolean,"needs_confirmation": boolean,"paused_at"?: string | null,"postpone_count"?: number,"reminders_sent"?: number,"review_started_on"?: string | null,"revision_count"?: number,"revision_note"?: string | null,"scheduled_at": string,"status"?: Database["public"]['Enums']["occurrence_status"],"task_id": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"awaiting_confirmation_since"?: string | null,"canceled_reason"?: string | null,"child_id"?: string,"child_postpone_count"?: number,"completed_step_positions"?: (number)[],"correction_count"?: number,"created_at"?: string,"crystals"?: number,"day"?: string,"done_at"?: string | null,"family_id"?: string,"id"?: string,"mark"?: Database["public"]['Enums']["occurrence_mark"] | null,"missed_choice"?: boolean,"needs_confirmation"?: boolean,"paused_at"?: string | null,"postpone_count"?: number,"reminders_sent"?: number,"review_started_on"?: string | null,"revision_count"?: number,"revision_note"?: string | null,"scheduled_at"?: string,"status"?: Database["public"]['Enums']["occurrence_status"],"task_id"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "occurrences_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "occurrences_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "occurrences_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "occurrences_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"pairing_attempts": {
                  Row: {
                    "attempted_at": string,"id": string,"succeeded": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempted_at"?: string,"id"?: string,"succeeded": boolean,"user_id": string
                  }
                  Update: {
                    "attempted_at"?: string,"id"?: string,"succeeded"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"pairing_codes": {
                  Row: {
                    "child_id": string,"code_hash": string,"created_at": string,"created_by": string,"expires_at": string,"id": string,"used_at": string | null,"pairing_code_snapshot": Json | null
                  }
                  ComputedFields: "pairing_code_snapshot"
                  Insert: {
                    "child_id": string,"code_hash": string,"created_at"?: string,"created_by": string,"expires_at": string,"id"?: string,"used_at"?: string | null
                  }
                  Update: {
                    "child_id"?: string,"code_hash"?: string,"created_at"?: string,"created_by"?: string,"expires_at"?: string,"id"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pairing_codes_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pairing_codes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_color": string,"created_at": string,"display_name": string,"family_id": string,"id": string,"kind": Database["public"]['Enums']["profile_kind"],"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_color": string,"created_at"?: string,"display_name": string,"family_id": string,"id"?: string,"kind": Database["public"]['Enums']["profile_kind"],"user_id"?: string | null
                  }
                  Update: {
                    "avatar_color"?: string,"created_at"?: string,"display_name"?: string,"family_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["profile_kind"],"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    }
                  ]
                },"skills": {
                  Row: {
                    "created_at": string,"description": string,"family_id": string | null,"icon": string,"id": string,"key": string | null,"modes": (Database["public"]['Enums']["child_mode"])[],"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"family_id"?: string | null,"icon": string,"id"?: string,"key"?: string | null,"modes": (Database["public"]['Enums']["child_mode"])[],"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"family_id"?: string | null,"icon"?: string,"id"?: string,"key"?: string | null,"modes"?: (Database["public"]['Enums']["child_mode"])[],"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "skills_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    }
                  ]
                },"task_skills": {
                  Row: {
                    "created_at": string,"is_primary": boolean,"skill_id": string,"task_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"is_primary"?: boolean,"skill_id": string,"task_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"is_primary"?: boolean,"skill_id"?: string,"task_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_skills_skill_id_fkey"
      columns: ["skill_id"]
isOneToOne: false
      referencedRelation: "skills"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_skills_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"task_steps": {
                  Row: {
                    "created_at": string,"id": string,"position": number,"task_id": string,"text": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"position": number,"task_id": string,"text": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"position"?: number,"task_id"?: string,"text"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_steps_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "category": Database["public"]['Enums']["task_category"],"child_id": string,"choice_group_id": string | null,"choice_position": number | null,"confirmation_released_by": Database["public"]['Enums']["confirmation_released_by"] | null,"created_at": string,"created_by": string,"crystals": number,"days_of_week": (number)[],"due_date": string | null,"family_id": string,"icon": string,"id": string,"needs_confirmation": boolean,"status": Database["public"]['Enums']["task_status"],"time_of_day": string,"timer_minutes": number | null,"title": string,"updated_at": string,"updated_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category": Database["public"]['Enums']["task_category"],"child_id": string,"choice_group_id"?: string | null,"choice_position"?: number | null,"confirmation_released_by"?: Database["public"]['Enums']["confirmation_released_by"] | null,"created_at"?: string,"created_by": string,"crystals"?: number,"days_of_week"?: (number)[],"due_date"?: string | null,"family_id": string,"icon": string,"id"?: string,"needs_confirmation"?: boolean,"status"?: Database["public"]['Enums']["task_status"],"time_of_day": string,"timer_minutes"?: number | null,"title": string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Update: {
                    "category"?: Database["public"]['Enums']["task_category"],"child_id"?: string,"choice_group_id"?: string | null,"choice_position"?: number | null,"confirmation_released_by"?: Database["public"]['Enums']["confirmation_released_by"] | null,"created_at"?: string,"created_by"?: string,"crystals"?: number,"days_of_week"?: (number)[],"due_date"?: string | null,"family_id"?: string,"icon"?: string,"id"?: string,"needs_confirmation"?: boolean,"status"?: Database["public"]['Enums']["task_status"],"time_of_day"?: string,"timer_minutes"?: number | null,"title"?: string,"updated_at"?: string,"updated_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_choice_group_id_fkey"
      columns: ["choice_group_id"]
isOneToOne: false
      referencedRelation: "choice_groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_family_id_fkey"
      columns: ["family_id"]
isOneToOne: false
      referencedRelation: "families"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "child_balances": {
                  Row: {
                    "balance": number | null,"child_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "ledger_entries_child_id_fkey"
      columns: ["child_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accept_confirmation_release":
{ Args: { "task_id": string }; Returns: {
              "category": Database["public"]['Enums']["task_category"],
"child_id": string,
"choice_group_id": string | null,
"choice_position": number | null,
"confirmation_released_by": Database["public"]['Enums']["confirmation_released_by"] | null,
"created_at": string,
"created_by": string,
"crystals": number,
"days_of_week": (number)[],
"due_date": string | null,
"family_id": string,
"icon": string,
"id": string,
"needs_confirmation": boolean,
"status": Database["public"]['Enums']["task_status"],
"time_of_day": string,
"timer_minutes": number | null,
"title": string,
"updated_at": string,
"updated_by": string | null,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"accept_invite":
{ Args: { "avatar_color": string,"code": string,"display_name": string }; Returns: Json
                           },
"act_as_child":
{ Args: { "action": string,"args"?: Json,"child_id": string }; Returns: Json
                           },
"acting_child_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"acting_guardian_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"add_child":
{ Args: { "avatar_color": string,"birth_month": string,"display_name": string,"mode": Database["public"]['Enums']["child_mode"] }; Returns: {
              "avatar_color": string,
"created_at": string,
"display_name": string,
"family_id": string,
"id": string,
"kind": Database["public"]['Enums']["profile_kind"],
"user_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "profiles"
        isOneToOne: true
        isSetofReturn: false
      } },
"adjust_occurrence":
{ Args: { "occurrence_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"alert_default_delivery":
{ Args: { "kind": Database["public"]['Enums']["alert_kind"] }; Returns: Database["public"]['Enums']["alert_delivery"]
                           },
"apply_confirmation_automation":
{ Args: { "child_id": string,"new_level": Database["public"]['Enums']["skill_level"],"old_level": Database["public"]['Enums']["skill_level"],"only_suggest"?: boolean,"skill_id": string }; Returns: undefined
                           },
"approve_locked":
{ Args: { "actor": Database["public"]['CompositeTypes']["occurrence_actor"],"as_of"?: string,"target": Omit<Database["public"]['Tables']["occurrences"]['Row'], Database["public"]['Tables']["occurrences"]['ComputedFields']> }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"approve_occurrence":
{ Args: { "occurrence_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"approve_occurrences":
{ Args: { "occurrence_ids": (string)[] }; Returns: {
              "detail": Json,"error_code": string,"occurrence_id": string,"result": string
            }[]
                           },
"assert_avatar_color":
{ Args: { "value": string }; Returns: undefined
                           },
"assert_can_read_child_crystals":
{ Args: { "child_id": string }; Returns: {
              "avatar_color": string,
"created_at": string,
"display_name": string,
"family_id": string,
"id": string,
"kind": Database["public"]['Enums']["profile_kind"],
"user_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "profiles"
        isOneToOne: true
        isSetofReturn: false
      } },
"assert_child_of_family":
{ Args: { "child_id": string,"family_id": string }; Returns: undefined
                           },
"assert_profile_of_family":
{ Args: { "column_name": string,"family_id": string,"profile_id": string }; Returns: undefined
                           },
"assert_skill_available":
{ Args: { "family_id": string,"skill_id": string }; Returns: undefined
                           },
"assert_task_version":
{ Args: { "expected_version": number,"target": Omit<Database["public"]['Tables']["tasks"]['Row'], Database["public"]['Tables']["tasks"]['ComputedFields']> }; Returns: undefined
                           },
"assert_timezone":
{ Args: { "value": string }; Returns: undefined
                           },
"assert_transition":
{ Args: { "action": string,"actor": Database["public"]['CompositeTypes']["occurrence_actor"],"canceled_reason"?: string,"current_status": Database["public"]['Enums']["occurrence_status"] }; Returns: undefined
                           },
"assert_valid_name":
{ Args: { "max_length": number,"value": string }; Returns: undefined
                           },
"attend_help_request":
{ Args: { "help_request_id": string }; Returns: {
              "attended_at": string | null,
"attended_by": string | null,
"created_at": string,
"id": string,
"occurrence_id": string,
"step_position": number | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "help_requests"
        isOneToOne: true
        isSetofReturn: false
      } },
"avatar_colors":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"award_badge":
{ Args: { "child_id": string,"skill_id"?: string,"type": Database["public"]['Enums']["badge_type"] }; Returns: boolean
                           },
"cancel_invite":
{ Args: { "invite_id": string }; Returns: Json
                           },
"cancel_occurrence":
{ Args: { "occurrence_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"child_snapshot":
{ Args: { "child_id": string }; Returns: Json
                           },
"choice_day_options":
{ Args: { "day": string,"group_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: false
        isSetofReturn: true
      } },
"choice_group_snapshot":
{ Args: { "group_id": string }; Returns: Json
                           },
"choose_option":
{ Args: { "group_day_id": string,"occurrence_id": string }; Returns: {
              "child_id": string,
"child_order": (string)[] | null,
"chosen_at": string | null,
"chosen_occurrence_id": string | null,
"closed_at": string | null,
"created_at": string,
"day": string,
"family_id": string,
"group_id": string,
"id": string,
"ordered_at": string | null,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "choice_group_days"
        isOneToOne: true
        isSetofReturn: false
      } },
"clean_cron_history":
{ Args: { "as_of"?: string }; Returns: number
                           },
"clean_invite_attempts":
{ Args: { "as_of"?: string }; Returns: number
                           },
"clean_pairing_attempts":
{ Args: { "as_of"?: string }; Returns: number
                           },
"close_past_days":
{ Args: { "as_of": string,"family_id": string }; Returns: number
                           },
"complete_occurrence":
{ Args: { "occurrence_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"correct_occurrence":
{ Args: { "occurrence_id": string,"reason": string }; Returns: Json
                           },
"correction_preview":
{ Args: { "occurrence_id": string }; Returns: {
              "balance": number,"credit": number
            }[]
                           },
"create_alert":
{ Args: { "child_id"?: string,"family_id": string,"kind": Database["public"]['Enums']["alert_kind"],"occurrence_id"?: string,"payload"?: Json,"task_id"?: string }; Returns: {
              "child_id": string | null,
"created_at": string,
"delivery": Database["public"]['Enums']["alert_delivery"],
"family_id": string,
"id": string,
"kind": Database["public"]['Enums']["alert_kind"],
"occurrence_id": string | null,
"payload": NonNullable<Json>,
"read_by": (string)[],
"task_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "alerts"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_family":
{ Args: { "avatar_color": string,"display_name": string,"family_name": string,"timezone"?: string }; Returns: Json
                           },
"create_invite":
{ Args: { "invited_name": string }; Returns: Json
                           },
"create_pairing_code":
{ Args: { "child_id": string }; Returns: Json
                           },
"cron_jobs":
{ Args: Record<PropertyKey, never>; Returns: {
              "active": boolean,"command": string,"jobname": string,"schedule": string
            }[]
                           },
"crystal_summary":
{ Args: { "child_id": string }; Returns: {
              "balance": number,"on_the_way": number
            }[]
                           },
"current_actor":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['CompositeTypes']["occurrence_actor"]
                          SetofOptions: {
        from: "*"
        to: "occurrence_actor"
        isOneToOne: true
        isSetofReturn: false
      } },
"current_family_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"current_profile":
{ Args: Record<PropertyKey, never>; Returns: {
              "avatar_color": string,
"created_at": string,
"display_name": string,
"family_id": string,
"id": string,
"kind": Database["public"]['Enums']["profile_kind"],
"user_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "profiles"
        isOneToOne: true
        isSetofReturn: false
      } },
"daily_cleanup":
{ Args: { "as_of"?: string }; Returns: Json
                           },
"decline_confirmation_release":
{ Args: { "task_id": string }; Returns: {
              "category": Database["public"]['Enums']["task_category"],
"child_id": string,
"choice_group_id": string | null,
"choice_position": number | null,
"confirmation_released_by": Database["public"]['Enums']["confirmation_released_by"] | null,
"created_at": string,
"created_by": string,
"crystals": number,
"days_of_week": (number)[],
"due_date": string | null,
"family_id": string,
"icon": string,
"id": string,
"needs_confirmation": boolean,
"status": Database["public"]['Enums']["task_status"],
"time_of_day": string,
"timer_minutes": number | null,
"title": string,
"updated_at": string,
"updated_by": string | null,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"delete_orphan_anonymous_users":
{ Args: { "as_of"?: string }; Returns: number
                           },
"device_json":
{ Args: { "device": Omit<Database["public"]['Tables']["devices"]['Row'], Database["public"]['Tables']["devices"]['ComputedFields']> }; Returns: Json
                           },
"device_snapshot":
{ Args: { "device": Omit<Database["public"]['Tables']["devices"]['Row'], Database["public"]['Tables']["devices"]['ComputedFields']> }; Returns: Json
                           },
"family_timezone":
{ Args: { "family_id": string }; Returns: string
                           },
"finish_focus":
{ Args: { "occurrence_id": string }; Returns: boolean
                           },
"generate_today":
{ Args: { "as_of": string,"family_id": string }; Returns: number
                           },
"get_my_context":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"invite_code_hash":
{ Args: { "normalized_code": string }; Returns: string
                           },
"invite_snapshot":
{ Args: { "invite": Omit<Database["public"]['Tables']["invites"]['Row'], Database["public"]['Tables']["invites"]['ComputedFields']> }; Returns: Json
                           },
"is_anonymous_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_guardian_notice":
{ Args: { "entry": Omit<Database["public"]['Tables']["audit_log"]['Row'], Database["public"]['Tables']["audit_log"]['ComputedFields']>,"reader": string }; Returns: boolean
                           },
"is_valid_days_of_week":
{ Args: { "days": (number)[] }; Returns: boolean
                           },
"last_open_date":
{ Args: { "day": string,"review_started_on": string,"status": Database["public"]['Enums']["occurrence_status"] }; Returns: string
                           },
"list_crystal_statement":
{ Args: { "before_created_at"?: string,"before_id"?: string,"child_id": string,"max_count"?: number }; Returns: {
              "amount": number,"author_kind": string,"author_name": string,"created_at": string,"id": string,"kind": Database["public"]['Enums']["ledger_kind"],"linked_id": string,"occurrence_id": string,"reason": string,"reverses_id": string,"task_title": string
            }[]
                           },
"list_skill_progress":
{ Args: { "child_id": string,"max_footprints"?: number }; Returns: {
              "days_practiced": number,"footprints": Json,"icon": string,"level": Database["public"]['Enums']["skill_level"],"level_changed_at": string,"level_dropped": boolean,"name": string,"skill_id": string,"skill_key": string
            }[]
                           },
"list_system_notices":
{ Args: { "max_count"?: number }; Returns: {
              "action": string,"actor_id": string,"actor_name": string,"child_id": string,"created_at": string,"details": Json,"entity": string,"entity_id": string,"id": string,"pending": boolean,"read": boolean,"scheduled_at": string,"seq": number,"task_id": string,"task_title": string
            }[]
                           },
"lock_child_for":
{ Args: { "actor": Database["public"]['CompositeTypes']["occurrence_actor"],"target_id": string }; Returns: {
              "avatar_color": string,
"created_at": string,
"display_name": string,
"family_id": string,
"id": string,
"kind": Database["public"]['Enums']["profile_kind"],
"user_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "profiles"
        isOneToOne: true
        isSetofReturn: false
      } },
"lock_child_ledger":
{ Args: { "child_id": string }; Returns: undefined
                           },
"lock_choice_day_for_child":
{ Args: { "target_id": string }; Returns: {
              "child_id": string,
"child_order": (string)[] | null,
"chosen_at": string | null,
"chosen_occurrence_id": string | null,
"closed_at": string | null,
"created_at": string,
"day": string,
"family_id": string,
"group_id": string,
"id": string,
"ordered_at": string | null,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "choice_group_days"
        isOneToOne: true
        isSetofReturn: false
      } },
"lock_occurrence_for":
{ Args: { "actor": Database["public"]['CompositeTypes']["occurrence_actor"],"target_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"lock_task_for":
{ Args: { "actor": Database["public"]['CompositeTypes']["occurrence_actor"],"target_id": string }; Returns: {
              "category": Database["public"]['Enums']["task_category"],
"child_id": string,
"choice_group_id": string | null,
"choice_position": number | null,
"confirmation_released_by": Database["public"]['Enums']["confirmation_released_by"] | null,
"created_at": string,
"created_by": string,
"crystals": number,
"days_of_week": (number)[],
"due_date": string | null,
"family_id": string,
"icon": string,
"id": string,
"needs_confirmation": boolean,
"status": Database["public"]['Enums']["task_status"],
"time_of_day": string,
"timer_minutes": number | null,
"title": string,
"updated_at": string,
"updated_by": string | null,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"mark_alerts_read":
{ Args: { "alert_ids": (string)[] }; Returns: {
              "child_id": string | null,
"created_at": string,
"delivery": Database["public"]['Enums']["alert_delivery"],
"family_id": string,
"id": string,
"kind": Database["public"]['Enums']["alert_kind"],
"occurrence_id": string | null,
"payload": NonNullable<Json>,
"read_by": (string)[],
"task_id": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "alerts"
        isOneToOne: false
        isSetofReturn: true
      } },
"mark_notices_read":
{ Args: { "audit_ids": (string)[] }; Returns: number
                           },
"mark_step":
{ Args: { "done": boolean,"occurrence_id": string,"step_position": number }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"move_occurrence":
{ Args: { "action": string,"new_status": Database["public"]['Enums']["occurrence_status"],"target_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"next_skill_level":
{ Args: { "child_id": string,"current_level": Database["public"]['Enums']["skill_level"],"skill_id": string }; Returns: Database["public"]['Enums']["skill_level"]
                           },
"normalize_birth_month":
{ Args: { "birth_month": string,"family_id": string }; Returns: string
                           },
"normalize_invite_code":
{ Args: { "code": string }; Returns: string
                           },
"normalize_pairing_code":
{ Args: { "code": string }; Returns: string
                           },
"normalize_revision_note":
{ Args: { "note": string }; Returns: string
                           },
"occurrence_mark_for":
{ Args: { "target": Omit<Database["public"]['Tables']["occurrences"]['Row'], Database["public"]['Tables']["occurrences"]['ComputedFields']> }; Returns: Database["public"]['Enums']["occurrence_mark"]
                           },
"orphan_anonymous_users":
{ Args: { "as_of"?: string }; Returns: string[]
                           },
"pair_device":
{ Args: { "code": string,"platform": Database["public"]['Enums']["device_platform"] }; Returns: Json
                           },
"pairing_code_hash":
{ Args: { "normalized_code": string }; Returns: string
                           },
"pairing_code_snapshot":
{ Args: { "code_row": Omit<Database["public"]['Tables']["pairing_codes"]['Row'], Database["public"]['Tables']["pairing_codes"]['ComputedFields']> }; Returns: Json
                           },
"pause_occurrence":
{ Args: { "occurrence_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"postpone_occurrence":
{ Args: { "new_time": string,"occurrence_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"raise_rule_error":
{ Args: { "code": string,"detail"?: Json }; Returns: undefined
                           },
"random_invite_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"random_pairing_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"read_release_suggestions":
{ Args: { "reader": string,"task_id": string }; Returns: undefined
                           },
"recalculate_skill_levels":
{ Args: { "after_correction"?: boolean,"occurrence_id": string }; Returns: undefined
                           },
"record_footprints":
{ Args: { "occurrence_id": string }; Returns: undefined
                           },
"release_suggestion_pending":
{ Args: { "action": string,"seq": number,"task_id": string }; Returns: boolean
                           },
"remove_choice_group":
{ Args: { "expected_version": number,"group_id": string }; Returns: Json
                           },
"request_help":
{ Args: { "occurrence_id": string,"step_position"?: number }; Returns: {
              "attended_at": string | null,
"attended_by": string | null,
"created_at": string,
"id": string,
"occurrence_id": string,
"step_position": number | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "help_requests"
        isOneToOne: true
        isSetofReturn: false
      } },
"request_revision":
{ Args: { "note": string,"occurrence_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"require_guardian":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['CompositeTypes']["occurrence_actor"]
                          SetofOptions: {
        from: "*"
        to: "occurrence_actor"
        isOneToOne: true
        isSetofReturn: false
      } },
"resume_occurrence":
{ Args: { "occurrence_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"return_paused":
{ Args: { "as_of": string,"family_id": string }; Returns: number
                           },
"revoke_device":
{ Args: { "child_id": string }; Returns: Json
                           },
"revoke_inactive_devices":
{ Args: { "as_of"?: string }; Returns: number
                           },
"rule_error_codes":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"rule_error_result":
{ Args: { "code": string,"detail"?: Json }; Returns: Json
                           },
"rules_config":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"rules_hours":
{ Args: { "key": string }; Returns: string
                           },
"run_all_families":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"run_demo_jobs":
{ Args: { "as_of"?: string }; Returns: Json
                           },
"run_family_jobs":
{ Args: { "as_of"?: string,"family_id": string }; Returns: Json
                           },
"save_choice_group":
{ Args: { "choice_group": Json,"expected_version"?: number }; Returns: Json
                           },
"save_task":
{ Args: { "expected_version"?: number,"task": Json }; Returns: {
              "category": Database["public"]['Enums']["task_category"],
"child_id": string,
"choice_group_id": string | null,
"choice_position": number | null,
"confirmation_released_by": Database["public"]['Enums']["confirmation_released_by"] | null,
"created_at": string,
"created_by": string,
"crystals": number,
"days_of_week": (number)[],
"due_date": string | null,
"family_id": string,
"icon": string,
"id": string,
"needs_confirmation": boolean,
"status": Database["public"]['Enums']["task_status"],
"time_of_day": string,
"timer_minutes": number | null,
"title": string,
"updated_at": string,
"updated_by": string | null,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_order":
{ Args: { "group_day_id": string,"occurrence_ids": (string)[] }; Returns: {
              "child_id": string,
"child_order": (string)[] | null,
"chosen_at": string | null,
"chosen_occurrence_id": string | null,
"closed_at": string | null,
"created_at": string,
"day": string,
"family_id": string,
"group_id": string,
"id": string,
"ordered_at": string | null,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "choice_group_days"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_task_status":
{ Args: { "expected_version": number,"status": Database["public"]['Enums']["task_status"],"task_id": string }; Returns: {
              "category": Database["public"]['Enums']["task_category"],
"child_id": string,
"choice_group_id": string | null,
"choice_position": number | null,
"confirmation_released_by": Database["public"]['Enums']["confirmation_released_by"] | null,
"created_at": string,
"created_by": string,
"crystals": number,
"days_of_week": (number)[],
"due_date": string | null,
"family_id": string,
"icon": string,
"id": string,
"needs_confirmation": boolean,
"status": Database["public"]['Enums']["task_status"],
"time_of_day": string,
"timer_minutes": number | null,
"title": string,
"updated_at": string,
"updated_by": string | null,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "tasks"
        isOneToOne: true
        isSetofReturn: false
      } },
"settle_occurrence":
{ Args: { "occurrence_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"skip_today":
{ Args: { "occurrence_id": string,"reason"?: string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"start_occurrence":
{ Args: { "occurrence_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"awaiting_confirmation_since": string | null,
"canceled_reason": string | null,
"child_id": string,
"child_postpone_count": number,
"completed_step_positions": (number)[],
"correction_count": number,
"created_at": string,
"crystals": number,
"day": string,
"done_at": string | null,
"family_id": string,
"id": string,
"mark": Database["public"]['Enums']["occurrence_mark"] | null,
"missed_choice": boolean,
"needs_confirmation": boolean,
"paused_at": string | null,
"postpone_count": number,
"reminders_sent": number,
"review_started_on": string | null,
"revision_count": number,
"revision_note": string | null,
"scheduled_at": string,
"status": Database["public"]['Enums']["occurrence_status"],
"task_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"suggest_once":
{ Args: { "kind": Database["public"]['Enums']["alert_kind"],"since": string,"skill_id": string,"target": Omit<Database["public"]['Tables']["tasks"]['Row'], Database["public"]['Tables']["tasks"]['ComputedFields']> }; Returns: undefined
                           },
"sync_today_choice_group":
{ Args: { "actor_id"?: string,"as_of"?: string,"group_id": string }; Returns: undefined
                           },
"sync_today_occurrence":
{ Args: { "actor_id"?: string,"as_of"?: string,"task_id": string }; Returns: undefined
                           },
"system_approve_due":
{ Args: { "as_of"?: string,"family_id"?: string }; Returns: number
                           },
"task_snapshot":
{ Args: { "task_id": string }; Returns: Json
                           },
"touch_device":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"update_child":
{ Args: { "auto_release_confirmation": boolean,"avatar_color": string,"birth_month": string,"child_id": string,"display_name": string }; Returns: {
              "avatar_color": string,
"created_at": string,
"display_name": string,
"family_id": string,
"id": string,
"kind": Database["public"]['Enums']["profile_kind"],
"user_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "profiles"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_family":
{ Args: { "name": string,"timezone": string }; Returns: {
              "created_at": string,
"id": string,
"is_demo": boolean,
"name": string,
"timezone": string
            }
                          SetofOptions: {
        from: "*"
        to: "families"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_my_profile":
{ Args: { "avatar_color": string,"display_name": string }; Returns: {
              "avatar_color": string,
"created_at": string,
"display_name": string,
"family_id": string,
"id": string,
"kind": Database["public"]['Enums']["profile_kind"],
"user_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "profiles"
        isOneToOne: true
        isSetofReturn: false
      } },
"write_audit":
{ Args: { "action": string,"actor_id": string,"after_data": Json,"before_data": Json,"entity": string,"entity_id": string,"family_id": string }; Returns: string
                           }
          }
          Enums: {
            "alert_delivery": "now"|"digest","alert_kind": "help_requested"|"auto_approved"|"level_up"|"level_down"|"confirmation_released"|"confirmation_release_suggested"|"confirmation_restored"|"confirmation_restore_suggested"|"correction_made"|"completed_without_confirmation"|"not_done"|"returned_to_todo"|"guardian_joined"|"device_paired","badge_type": "first_task"|"step_by_step"|"focus"|"path_opened"|"on_my_own"|"trust"|"map_revealed"|"did_not_give_up"|"i_decide"|"prepared"|"family_moment"|"my_proposal"|"new_agreement"|"my_week","child_mode": "child"|"teen","choice_group_kind": "order"|"one_of_three","confirmation_released_by": "guardians"|"suggestion"|"app","device_platform": "android"|"ios"|"web","device_revoked_reason": "replaced"|"guardian"|"inactive","ledger_kind": "credit"|"redemption"|"reversal"|"family_adjustment","occurrence_mark": "independent"|"reminded"|"helped","occurrence_status": "todo"|"in_progress"|"paused"|"awaiting_confirmation"|"in_review"|"done"|"not_done"|"canceled","profile_kind": "guardian"|"child","skill_level": "with_help"|"with_reminder"|"independent","task_category": "home"|"school"|"self_care"|"family"|"leisure","task_status": "active"|"paused"|"canceled"
          }
          CompositeTypes: {
            "occurrence_actor": {
                        "profile_id": string | null,"family_id": string | null,"kind": Database["public"]['Enums']["profile_kind"] | null,"mode": Database["public"]['Enums']["child_mode"] | null
                      }
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "alert_delivery": ["now", "digest"],"alert_kind": ["help_requested", "auto_approved", "level_up", "level_down", "confirmation_released", "confirmation_release_suggested", "confirmation_restored", "confirmation_restore_suggested", "correction_made", "completed_without_confirmation", "not_done", "returned_to_todo", "guardian_joined", "device_paired"],"badge_type": ["first_task", "step_by_step", "focus", "path_opened", "on_my_own", "trust", "map_revealed", "did_not_give_up", "i_decide", "prepared", "family_moment", "my_proposal", "new_agreement", "my_week"],"child_mode": ["child", "teen"],"choice_group_kind": ["order", "one_of_three"],"confirmation_released_by": ["guardians", "suggestion", "app"],"device_platform": ["android", "ios", "web"],"device_revoked_reason": ["replaced", "guardian", "inactive"],"ledger_kind": ["credit", "redemption", "reversal", "family_adjustment"],"occurrence_mark": ["independent", "reminded", "helped"],"occurrence_status": ["todo", "in_progress", "paused", "awaiting_confirmation", "in_review", "done", "not_done", "canceled"],"profile_kind": ["guardian", "child"],"skill_level": ["with_help", "with_reminder", "independent"],"task_category": ["home", "school", "self_care", "family", "leisure"],"task_status": ["active", "paused", "canceled"]
          }
        }
} as const
