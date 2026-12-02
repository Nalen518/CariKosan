export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      ai_guest_blocks: {
        Row: {
          anon_session_id: string | null;
          blocked_until: string;
          created_at: string;
          created_by: string | null;
          id: string;
          ip_hash: string | null;
          log_id: string | null;
        };
        Insert: {
          anon_session_id?: string | null;
          blocked_until: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          ip_hash?: string | null;
          log_id?: string | null;
        };
        Update: {
          anon_session_id?: string | null;
          blocked_until?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          ip_hash?: string | null;
          log_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ai_guest_blocks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_guest_blocks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_guest_blocks_log_id_fkey";
            columns: ["log_id"];
            isOneToOne: false;
            referencedRelation: "ai_query_logs";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_query_logs: {
        Row: {
          action: Database["public"]["Enums"]["ai_log_action"] | null;
          action_note: string | null;
          anon_session_id: string | null;
          classification: Database["public"]["Enums"]["ai_classification"];
          created_at: string;
          endpoint: Database["public"]["Enums"]["ai_endpoint"];
          flag_reasons: string[];
          id: string;
          ip_hash: string | null;
          latency_ms: number | null;
          model: string | null;
          parsed_filters: Json | null;
          query_text: string;
          response_text: string | null;
          response_type: string | null;
          result_ids: string[];
          reviewed_at: string | null;
          reviewed_by: string | null;
          user_id: string | null;
        };
        Insert: {
          action?: Database["public"]["Enums"]["ai_log_action"] | null;
          action_note?: string | null;
          anon_session_id?: string | null;
          classification?: Database["public"]["Enums"]["ai_classification"];
          created_at?: string;
          endpoint: Database["public"]["Enums"]["ai_endpoint"];
          flag_reasons?: string[];
          id?: string;
          ip_hash?: string | null;
          latency_ms?: number | null;
          model?: string | null;
          parsed_filters?: Json | null;
          query_text: string;
          response_text?: string | null;
          response_type?: string | null;
          result_ids?: string[];
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          user_id?: string | null;
        };
        Update: {
          action?: Database["public"]["Enums"]["ai_log_action"] | null;
          action_note?: string | null;
          anon_session_id?: string | null;
          classification?: Database["public"]["Enums"]["ai_classification"];
          created_at?: string;
          endpoint?: Database["public"]["Enums"]["ai_endpoint"];
          flag_reasons?: string[];
          id?: string;
          ip_hash?: string | null;
          latency_ms?: number | null;
          model?: string | null;
          parsed_filters?: Json | null;
          query_text?: string;
          response_text?: string | null;
          response_type?: string | null;
          result_ids?: string[];
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "ai_query_logs_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_query_logs_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_query_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ai_query_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      areas: {
        Row: {
          id: string;
          name: string;
        };
        Insert: {
          id?: string;
          name: string;
        };
        Update: {
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          at: string;
          id: string;
          meta: Json;
          reason: string | null;
          target_id: string;
          target_type: string;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          at?: string;
          id?: string;
          meta?: Json;
          reason?: string | null;
          target_id: string;
          target_type: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          at?: string;
          id?: string;
          meta?: Json;
          reason?: string | null;
          target_id?: string;
          target_type?: string;
        };
        Relationships: [];
      };
      campuses: {
        Row: {
          id: string;
          location: unknown;
          name: string;
          short_name: string;
        };
        Insert: {
          id: string;
          location: unknown;
          name: string;
          short_name: string;
        };
        Update: {
          id?: string;
          location?: unknown;
          name?: string;
          short_name?: string;
        };
        Relationships: [];
      };
      favorites: {
        Row: {
          created_at: string;
          listing_id: string;
          tenant_id: string;
        };
        Insert: {
          created_at?: string;
          listing_id: string;
          tenant_id: string;
        };
        Update: {
          created_at?: string;
          listing_id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "favorites_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listing_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "favorites_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "favorites_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "favorites_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      idempotency_keys: {
        Row: {
          created_at: string;
          endpoint: string;
          key: string;
          response: Json;
          status_code: number;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          endpoint: string;
          key: string;
          response: Json;
          status_code: number;
          user_id: string;
        };
        Update: {
          created_at?: string;
          endpoint?: string;
          key?: string;
          response?: Json;
          status_code?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "idempotency_keys_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "idempotency_keys_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      inquiries: {
        Row: {
          created_at: string;
          id: string;
          last_message_at: string;
          listing_id: string;
          owner_id: string;
          tenant_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          last_message_at?: string;
          listing_id: string;
          owner_id: string;
          tenant_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_message_at?: string;
          listing_id?: string;
          owner_id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inquiries_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listing_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiries_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiries_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiries_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiries_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiries_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      inquiry_messages: {
        Row: {
          body: string;
          contains_contact: boolean;
          created_at: string;
          id: string;
          inquiry_id: string;
          sender_id: string;
        };
        Insert: {
          body: string;
          contains_contact?: boolean;
          created_at?: string;
          id?: string;
          inquiry_id: string;
          sender_id: string;
        };
        Update: {
          body?: string;
          contains_contact?: boolean;
          created_at?: string;
          id?: string;
          inquiry_id?: string;
          sender_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inquiry_messages_inquiry_id_fkey";
            columns: ["inquiry_id"];
            isOneToOne: false;
            referencedRelation: "inquiries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiry_messages_inquiry_id_fkey";
            columns: ["inquiry_id"];
            isOneToOne: false;
            referencedRelation: "inquiry_inbox";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiry_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiry_messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      inquiry_reads: {
        Row: {
          inquiry_id: string;
          last_read_at: string;
          user_id: string;
        };
        Insert: {
          inquiry_id: string;
          last_read_at?: string;
          user_id: string;
        };
        Update: {
          inquiry_id?: string;
          last_read_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inquiry_reads_inquiry_id_fkey";
            columns: ["inquiry_id"];
            isOneToOne: false;
            referencedRelation: "inquiries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiry_reads_inquiry_id_fkey";
            columns: ["inquiry_id"];
            isOneToOne: false;
            referencedRelation: "inquiry_inbox";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiry_reads_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiry_reads_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      listing_photos: {
        Row: {
          approved: boolean;
          created_at: string;
          id: string;
          listing_id: string;
          sort_order: number;
          storage_path: string;
        };
        Insert: {
          approved?: boolean;
          created_at?: string;
          id?: string;
          listing_id: string;
          sort_order?: number;
          storage_path: string;
        };
        Update: {
          approved?: boolean;
          created_at?: string;
          id?: string;
          listing_id?: string;
          sort_order?: number;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listing_photos_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listing_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listing_photos_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
        ];
      };
      listings: {
        Row: {
          address: string | null;
          area_id: string | null;
          available_rooms: number | null;
          cleaning_amount: number | null;
          cleaning_mode: Database["public"]["Enums"]["fee_mode"] | null;
          cooking_allowed: boolean | null;
          created_at: string;
          curfew: string | null;
          deposit: number | null;
          description: string | null;
          electricity_amount: number | null;
          electricity_mode: Database["public"]["Enums"]["fee_mode"] | null;
          facilities: string[];
          gender: Database["public"]["Enums"]["gender"] | null;
          guest_policy: Database["public"]["Enums"]["guest_policy"] | null;
          id: string;
          kos_name: string | null;
          location: unknown;
          moderation_note: string | null;
          monthly_total: number | null;
          needs_review: boolean;
          owner_id: string;
          pets_allowed: boolean | null;
          rating_avg: number | null;
          rating_count: number;
          rent: number | null;
          status: Database["public"]["Enums"]["listing_status"];
          submitted_at: string | null;
          title: string | null;
          total_rooms: number | null;
          updated_at: string;
          water_amount: number | null;
          water_mode: Database["public"]["Enums"]["fee_mode"] | null;
          wifi_amount: number | null;
          wifi_mode: Database["public"]["Enums"]["fee_mode"] | null;
        };
        Insert: {
          address?: string | null;
          area_id?: string | null;
          available_rooms?: number | null;
          cleaning_amount?: number | null;
          cleaning_mode?: Database["public"]["Enums"]["fee_mode"] | null;
          cooking_allowed?: boolean | null;
          created_at?: string;
          curfew?: string | null;
          deposit?: number | null;
          description?: string | null;
          electricity_amount?: number | null;
          electricity_mode?: Database["public"]["Enums"]["fee_mode"] | null;
          facilities?: string[];
          gender?: Database["public"]["Enums"]["gender"] | null;
          guest_policy?: Database["public"]["Enums"]["guest_policy"] | null;
          id?: string;
          kos_name?: string | null;
          location?: unknown;
          moderation_note?: string | null;
          monthly_total?: number | null;
          needs_review?: boolean;
          owner_id: string;
          pets_allowed?: boolean | null;
          rating_avg?: number | null;
          rating_count?: number;
          rent?: number | null;
          status?: Database["public"]["Enums"]["listing_status"];
          submitted_at?: string | null;
          title?: string | null;
          total_rooms?: number | null;
          updated_at?: string;
          water_amount?: number | null;
          water_mode?: Database["public"]["Enums"]["fee_mode"] | null;
          wifi_amount?: number | null;
          wifi_mode?: Database["public"]["Enums"]["fee_mode"] | null;
        };
        Update: {
          address?: string | null;
          area_id?: string | null;
          available_rooms?: number | null;
          cleaning_amount?: number | null;
          cleaning_mode?: Database["public"]["Enums"]["fee_mode"] | null;
          cooking_allowed?: boolean | null;
          created_at?: string;
          curfew?: string | null;
          deposit?: number | null;
          description?: string | null;
          electricity_amount?: number | null;
          electricity_mode?: Database["public"]["Enums"]["fee_mode"] | null;
          facilities?: string[];
          gender?: Database["public"]["Enums"]["gender"] | null;
          guest_policy?: Database["public"]["Enums"]["guest_policy"] | null;
          id?: string;
          kos_name?: string | null;
          location?: unknown;
          moderation_note?: string | null;
          monthly_total?: number | null;
          needs_review?: boolean;
          owner_id?: string;
          pets_allowed?: boolean | null;
          rating_avg?: number | null;
          rating_count?: number;
          rent?: number | null;
          status?: Database["public"]["Enums"]["listing_status"];
          submitted_at?: string | null;
          title?: string | null;
          total_rooms?: number | null;
          updated_at?: string;
          water_amount?: number | null;
          water_mode?: Database["public"]["Enums"]["fee_mode"] | null;
          wifi_amount?: number | null;
          wifi_mode?: Database["public"]["Enums"]["fee_mode"] | null;
        };
        Relationships: [
          {
            foreignKeyName: "listings_area_id_fkey";
            columns: ["area_id"];
            isOneToOne: false;
            referencedRelation: "areas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string;
          created_at: string;
          email_sent_at: string | null;
          id: string;
          link: string | null;
          read_at: string | null;
          title: string;
          type: Database["public"]["Enums"]["notification_type"];
          user_id: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          email_sent_at?: string | null;
          id?: string;
          link?: string | null;
          read_at?: string | null;
          title: string;
          type: Database["public"]["Enums"]["notification_type"];
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          email_sent_at?: string | null;
          id?: string;
          link?: string | null;
          read_at?: string | null;
          title?: string;
          type?: Database["public"]["Enums"]["notification_type"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      owner_availability: {
        Row: {
          blocked_dates: string[];
          owner_id: string;
          slot_minutes: number;
          updated_at: string;
          weekly: Json;
        };
        Insert: {
          blocked_dates?: string[];
          owner_id: string;
          slot_minutes?: number;
          updated_at?: string;
          weekly?: Json;
        };
        Update: {
          blocked_dates?: string[];
          owner_id?: string;
          slot_minutes?: number;
          updated_at?: string;
          weekly?: Json;
        };
        Relationships: [
          {
            foreignKeyName: "owner_availability_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: true;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "owner_availability_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      owner_verifications: {
        Row: {
          confidence: Json | null;
          consent_at: string;
          consent_text: string;
          decided_at: string | null;
          decided_by: string | null;
          dob_enc: string | null;
          id: string;
          name_enc: string | null;
          nik_enc: string | null;
          ocr_status: Database["public"]["Enums"]["ocr_status"] | null;
          owner_id: string;
          rationale: string | null;
          status: Database["public"]["Enums"]["verification_status"];
          storage_path: string | null;
          submitted_at: string;
        };
        Insert: {
          confidence?: Json | null;
          consent_at: string;
          consent_text: string;
          decided_at?: string | null;
          decided_by?: string | null;
          dob_enc?: string | null;
          id?: string;
          name_enc?: string | null;
          nik_enc?: string | null;
          ocr_status?: Database["public"]["Enums"]["ocr_status"] | null;
          owner_id: string;
          rationale?: string | null;
          status?: Database["public"]["Enums"]["verification_status"];
          storage_path?: string | null;
          submitted_at?: string;
        };
        Update: {
          confidence?: Json | null;
          consent_at?: string;
          consent_text?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          dob_enc?: string | null;
          id?: string;
          name_enc?: string | null;
          nik_enc?: string | null;
          ocr_status?: Database["public"]["Enums"]["ocr_status"] | null;
          owner_id?: string;
          rationale?: string | null;
          status?: Database["public"]["Enums"]["verification_status"];
          storage_path?: string | null;
          submitted_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "owner_verifications_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "owner_verifications_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "owner_verifications_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "owner_verifications_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          deleted_at: string | null;
          display_name: string | null;
          id: string;
          notification_prefs: Json;
          phone: string | null;
          role: Database["public"]["Enums"]["app_role"];
          role_chosen: boolean;
          status: Database["public"]["Enums"]["account_status"];
          updated_at: string;
          verified: boolean;
          verified_at: string | null;
        };
        Insert: {
          created_at?: string;
          deleted_at?: string | null;
          display_name?: string | null;
          id: string;
          notification_prefs?: Json;
          phone?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
          role_chosen?: boolean;
          status?: Database["public"]["Enums"]["account_status"];
          updated_at?: string;
          verified?: boolean;
          verified_at?: string | null;
        };
        Update: {
          created_at?: string;
          deleted_at?: string | null;
          display_name?: string | null;
          id?: string;
          notification_prefs?: Json;
          phone?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
          role_chosen?: boolean;
          status?: Database["public"]["Enums"]["account_status"];
          updated_at?: string;
          verified?: boolean;
          verified_at?: string | null;
        };
        Relationships: [];
      };
      rate_limits: {
        Row: {
          count: number;
          key: string;
          window_start: string;
        };
        Insert: {
          count?: number;
          key: string;
          window_start: string;
        };
        Update: {
          count?: number;
          key?: string;
          window_start?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          created_at: string;
          details: string | null;
          id: string;
          listing_action: string | null;
          outcome: Database["public"]["Enums"]["report_outcome"] | null;
          owner_action: string | null;
          reason: Database["public"]["Enums"]["report_reason"];
          reporter_id: string;
          resolution_note: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          status: Database["public"]["Enums"]["report_status"];
          target_id: string;
          target_type: Database["public"]["Enums"]["report_target"];
        };
        Insert: {
          created_at?: string;
          details?: string | null;
          id?: string;
          listing_action?: string | null;
          outcome?: Database["public"]["Enums"]["report_outcome"] | null;
          owner_action?: string | null;
          reason: Database["public"]["Enums"]["report_reason"];
          reporter_id: string;
          resolution_note?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          target_id: string;
          target_type: Database["public"]["Enums"]["report_target"];
        };
        Update: {
          created_at?: string;
          details?: string | null;
          id?: string;
          listing_action?: string | null;
          outcome?: Database["public"]["Enums"]["report_outcome"] | null;
          owner_action?: string | null;
          reason?: Database["public"]["Enums"]["report_reason"];
          reporter_id?: string;
          resolution_note?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: Database["public"]["Enums"]["report_status"];
          target_id?: string;
          target_type?: Database["public"]["Enums"]["report_target"];
        };
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      reviews: {
        Row: {
          created_at: string;
          id: string;
          listing_id: string;
          published_at: string | null;
          rating: number;
          status: Database["public"]["Enums"]["review_status"];
          tenant_id: string;
          text: string;
          viewing_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          listing_id: string;
          published_at?: string | null;
          rating: number;
          status?: Database["public"]["Enums"]["review_status"];
          tenant_id: string;
          text: string;
          viewing_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          listing_id?: string;
          published_at?: string | null;
          rating?: number;
          status?: Database["public"]["Enums"]["review_status"];
          tenant_id?: string;
          text?: string;
          viewing_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listing_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_viewing_id_fkey";
            columns: ["viewing_id"];
            isOneToOne: false;
            referencedRelation: "viewing_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_viewing_id_fkey";
            columns: ["viewing_id"];
            isOneToOne: false;
            referencedRelation: "viewings";
            referencedColumns: ["id"];
          },
        ];
      };
      viewings: {
        Row: {
          cancel_reason: string | null;
          cancelled_by: string | null;
          completed_at: string | null;
          created_at: string;
          end_at: string;
          id: string;
          inquiry_id: string | null;
          listing_id: string;
          note: string | null;
          owner_id: string;
          pending_reschedule: Json | null;
          reminder_24h_sent_at: string | null;
          reminder_2h_sent_at: string | null;
          start_at: string;
          status: Database["public"]["Enums"]["viewing_status"];
          stay_confirmed: boolean;
          stay_from: string | null;
          stay_to: string | null;
          tenant_id: string;
          unconfirmed_alert_sent_at: string | null;
          updated_at: string;
        };
        Insert: {
          cancel_reason?: string | null;
          cancelled_by?: string | null;
          completed_at?: string | null;
          created_at?: string;
          end_at: string;
          id?: string;
          inquiry_id?: string | null;
          listing_id: string;
          note?: string | null;
          owner_id: string;
          pending_reschedule?: Json | null;
          reminder_24h_sent_at?: string | null;
          reminder_2h_sent_at?: string | null;
          start_at: string;
          status?: Database["public"]["Enums"]["viewing_status"];
          stay_confirmed?: boolean;
          stay_from?: string | null;
          stay_to?: string | null;
          tenant_id: string;
          unconfirmed_alert_sent_at?: string | null;
          updated_at?: string;
        };
        Update: {
          cancel_reason?: string | null;
          cancelled_by?: string | null;
          completed_at?: string | null;
          created_at?: string;
          end_at?: string;
          id?: string;
          inquiry_id?: string | null;
          listing_id?: string;
          note?: string | null;
          owner_id?: string;
          pending_reschedule?: Json | null;
          reminder_24h_sent_at?: string | null;
          reminder_2h_sent_at?: string | null;
          start_at?: string;
          status?: Database["public"]["Enums"]["viewing_status"];
          stay_confirmed?: boolean;
          stay_from?: string | null;
          stay_to?: string | null;
          tenant_id?: string;
          unconfirmed_alert_sent_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "viewings_cancelled_by_fkey";
            columns: ["cancelled_by"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_cancelled_by_fkey";
            columns: ["cancelled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_inquiry_id_fkey";
            columns: ["inquiry_id"];
            isOneToOne: false;
            referencedRelation: "inquiries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_inquiry_id_fkey";
            columns: ["inquiry_id"];
            isOneToOne: false;
            referencedRelation: "inquiry_inbox";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listing_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      inquiry_inbox: {
        Row: {
          counterpart_display_name: string | null;
          counterpart_id: string | null;
          has_unread: boolean | null;
          id: string | null;
          last_at: string | null;
          last_body: string | null;
          listing_id: string | null;
          listing_title: string | null;
          unread_count: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "inquiries_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listing_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inquiries_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
        ];
      };
      listing_rows: {
        Row: {
          address: string | null;
          area_id: string | null;
          area_name: string | null;
          available_rooms: number | null;
          cleaning_amount: number | null;
          cleaning_mode: Database["public"]["Enums"]["fee_mode"] | null;
          cooking_allowed: boolean | null;
          cover_path: string | null;
          created_at: string | null;
          curfew: string | null;
          deposit: number | null;
          description: string | null;
          electricity_amount: number | null;
          electricity_mode: Database["public"]["Enums"]["fee_mode"] | null;
          facilities: string[] | null;
          gender: Database["public"]["Enums"]["gender"] | null;
          guest_policy: Database["public"]["Enums"]["guest_policy"] | null;
          id: string | null;
          kos_name: string | null;
          lat: number | null;
          lng: number | null;
          location: unknown;
          moderation_note: string | null;
          monthly_total: number | null;
          owner_display_name: string | null;
          owner_id: string | null;
          owner_verified: boolean | null;
          owner_verified_at: string | null;
          pets_allowed: boolean | null;
          rating_avg: number | null;
          rating_count: number | null;
          rent: number | null;
          status: Database["public"]["Enums"]["listing_status"] | null;
          submitted_at: string | null;
          title: string | null;
          total_rooms: number | null;
          updated_at: string | null;
          water_amount: number | null;
          water_mode: Database["public"]["Enums"]["fee_mode"] | null;
          wifi_amount: number | null;
          wifi_mode: Database["public"]["Enums"]["fee_mode"] | null;
        };
        Relationships: [
          {
            foreignKeyName: "listings_area_id_fkey";
            columns: ["area_id"];
            isOneToOne: false;
            referencedRelation: "areas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profile_cards: {
        Row: {
          deleted: boolean | null;
          display_name: string | null;
          id: string | null;
          role: Database["public"]["Enums"]["app_role"] | null;
          verified: boolean | null;
          verified_at: string | null;
        };
        Insert: {
          deleted?: never;
          display_name?: never;
          id?: string | null;
          role?: Database["public"]["Enums"]["app_role"] | null;
          verified?: boolean | null;
          verified_at?: string | null;
        };
        Update: {
          deleted?: never;
          display_name?: never;
          id?: string | null;
          role?: Database["public"]["Enums"]["app_role"] | null;
          verified?: boolean | null;
          verified_at?: string | null;
        };
        Relationships: [];
      };
      review_rows: {
        Row: {
          author_display_name: string | null;
          created_at: string | null;
          id: string | null;
          listing_id: string | null;
          listing_title: string | null;
          published_at: string | null;
          rating: number | null;
          status: Database["public"]["Enums"]["review_status"] | null;
          stay_confirmed: boolean | null;
          stay_from: string | null;
          stay_to: string | null;
          tenant_id: string | null;
          text: string | null;
          viewing_id: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listing_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_viewing_id_fkey";
            columns: ["viewing_id"];
            isOneToOne: false;
            referencedRelation: "viewing_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_viewing_id_fkey";
            columns: ["viewing_id"];
            isOneToOne: false;
            referencedRelation: "viewings";
            referencedColumns: ["id"];
          },
        ];
      };
      viewing_rows: {
        Row: {
          cancel_reason: string | null;
          cancelled_by: string | null;
          completed_at: string | null;
          created_at: string | null;
          end_at: string | null;
          id: string | null;
          inquiry_id: string | null;
          listing_area: string | null;
          listing_cover_path: string | null;
          listing_id: string | null;
          listing_kos_name: string | null;
          listing_title: string | null;
          note: string | null;
          owner_id: string | null;
          pending_reschedule: Json | null;
          reminder_24h_sent_at: string | null;
          reminder_2h_sent_at: string | null;
          start_at: string | null;
          status: Database["public"]["Enums"]["viewing_status"] | null;
          stay_confirmed: boolean | null;
          stay_from: string | null;
          stay_to: string | null;
          tenant_display_name: string | null;
          tenant_id: string | null;
          unconfirmed_alert_sent_at: string | null;
          updated_at: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "viewings_cancelled_by_fkey";
            columns: ["cancelled_by"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_cancelled_by_fkey";
            columns: ["cancelled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_inquiry_id_fkey";
            columns: ["inquiry_id"];
            isOneToOne: false;
            referencedRelation: "inquiries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_inquiry_id_fkey";
            columns: ["inquiry_id"];
            isOneToOne: false;
            referencedRelation: "inquiry_inbox";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listing_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profile_cards";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "viewings_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      admin_set_user_status: {
        Args: {
          p_action: string;
          p_admin: string;
          p_reason: string;
          p_user: string;
        };
        Returns: Database["public"]["Enums"]["account_status"];
      };
      admin_users: {
        Args: {
          p_limit?: number;
          p_offset?: number;
          p_q?: string;
          p_role?: Database["public"]["Enums"]["app_role"];
          p_status?: Database["public"]["Enums"]["account_status"];
        };
        Returns: {
          created_at: string;
          display_name: string;
          email: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          role_chosen: boolean;
          status: Database["public"]["Enums"]["account_status"];
          total: number;
          verified: boolean;
        }[];
      };
      choose_role: {
        Args: { p_role: Database["public"]["Enums"]["app_role"] };
        Returns: {
          created_at: string;
          deleted_at: string | null;
          display_name: string | null;
          id: string;
          notification_prefs: Json;
          phone: string | null;
          role: Database["public"]["Enums"]["app_role"];
          role_chosen: boolean;
          status: Database["public"]["Enums"]["account_status"];
          updated_at: string;
          verified: boolean;
          verified_at: string | null;
        };
        SetofOptions: {
          from: "*";
          to: "profiles";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      decide_verification: {
        Args: {
          p_admin: string;
          p_decision: string;
          p_id: string;
          p_rationale: string;
        };
        Returns: {
          owner_id: string;
          storage_path: string;
        }[];
      };
      erase_account: { Args: { p_user: string }; Returns: undefined };
      featured_listings: { Args: { p_limit?: number }; Returns: string[] };
      hit_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number };
        Returns: number;
      };
      job_complete_viewings: { Args: never; Returns: number };
      job_unconfirmed_alert: {
        Args: { p_alternatives: string; p_viewing: string };
        Returns: boolean;
      };
      job_viewing_reminders: { Args: never; Returns: number };
      listing_campus_distances: {
        Args: { p_limit?: number; p_listing: string };
        Returns: {
          campus_id: string;
          distance_km: number;
          name: string;
          short_name: string;
        }[];
      };
      moderate_listing: {
        Args: {
          p_admin: string;
          p_decision: string;
          p_id: string;
          p_note: string;
        };
        Returns: Database["public"]["Enums"]["listing_status"];
      };
      orphan_storage_objects: {
        Args: { p_bucket: string; p_limit: number; p_min_age: string };
        Returns: string[];
      };
      owner_busy_times: {
        Args: { p_from: string; p_owner: string; p_to: string };
        Returns: {
          end_at: string;
          start_at: string;
        }[];
      };
      pending_ktp_paths: { Args: { p_user: string }; Returns: string[] };
      resolve_report: {
        Args: {
          p_admin: string;
          p_id: string;
          p_listing_action: string;
          p_note: string;
          p_outcome: Database["public"]["Enums"]["report_outcome"];
          p_owner_action: string;
        };
        Returns: {
          owner_id: string;
          owner_status: Database["public"]["Enums"]["account_status"];
        }[];
      };
      review_ai_log: {
        Args: {
          p_action: Database["public"]["Enums"]["ai_log_action"];
          p_admin: string;
          p_id: string;
          p_note: string;
        };
        Returns: {
          user_id: string;
          user_status: Database["public"]["Enums"]["account_status"];
        }[];
      };
      search_listings: {
        Args: {
          p_areas?: string[];
          p_bbox?: number[];
          p_campus_id?: string;
          p_cooking_allowed?: boolean;
          p_facilities?: string[];
          p_gender?: Database["public"]["Enums"]["gender"];
          p_ids?: string[];
          p_limit?: number;
          p_max_distance_km?: number;
          p_no_curfew?: boolean;
          p_offset?: number;
          p_price_max?: number;
          p_price_min?: number;
          p_q?: string;
          p_sort?: string;
          p_verified_only?: boolean;
        };
        Returns: {
          distance_km: number;
          id: string;
          total_count: number;
        }[];
      };
      submit_verification: {
        Args: {
          p_confidence?: Json;
          p_consent_text: string;
          p_dob?: string;
          p_key: string;
          p_name?: string;
          p_nik?: string;
          p_ocr_status: Database["public"]["Enums"]["ocr_status"];
          p_owner: string;
          p_path: string;
        };
        Returns: string;
      };
      verification_fields: {
        Args: { p_id: string; p_key: string };
        Returns: {
          dob: string;
          name: string;
          nik: string;
        }[];
      };
    };
    Enums: {
      account_status: "active" | "warned" | "restricted" | "suspended";
      ai_classification: "normal" | "flagged" | "error" | "out_of_scope";
      ai_endpoint: "search" | "compare";
      ai_log_action: "dismiss" | "warn" | "restrict" | "escalate";
      app_role: "tenant" | "owner" | "admin";
      fee_mode: "included" | "fixed" | "estimate";
      gender: "putra" | "putri" | "campur";
      guest_policy: "none" | "same_gender_only" | "any";
      listing_status: "draft" | "pending_review" | "active" | "inactive" | "rejected";
      notification_type:
        | "viewing_requested"
        | "viewing_confirmed"
        | "viewing_cancelled"
        | "viewing_reschedule_proposed"
        | "viewing_reminder"
        | "viewing_unconfirmed_24h"
        | "inquiry_message"
        | "report_resolved"
        | "listing_moderated"
        | "verification_decided"
        | "review_published"
        | "account_warned"
        | "account_status_changed";
      ocr_status: "ok" | "low_confidence" | "failed";
      report_outcome: "action_taken" | "no_violation" | "duplicate";
      report_reason: "fake_photos" | "misleading_price" | "owner_unresponsive" | "other";
      report_status: "open" | "resolved";
      report_target: "listing" | "owner";
      review_status: "pending_stay" | "published" | "removed";
      verification_status: "pending_review" | "approved" | "rejected";
      viewing_status: "requested" | "confirmed" | "cancelled" | "completed" | "no_show";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      account_status: ["active", "warned", "restricted", "suspended"],
      ai_classification: ["normal", "flagged", "error", "out_of_scope"],
      ai_endpoint: ["search", "compare"],
      ai_log_action: ["dismiss", "warn", "restrict", "escalate"],
      app_role: ["tenant", "owner", "admin"],
      fee_mode: ["included", "fixed", "estimate"],
      gender: ["putra", "putri", "campur"],
      guest_policy: ["none", "same_gender_only", "any"],
      listing_status: ["draft", "pending_review", "active", "inactive", "rejected"],
      notification_type: [
        "viewing_requested",
        "viewing_confirmed",
        "viewing_cancelled",
        "viewing_reschedule_proposed",
        "viewing_reminder",
        "viewing_unconfirmed_24h",
        "inquiry_message",
        "report_resolved",
        "listing_moderated",
        "verification_decided",
        "review_published",
        "account_warned",
        "account_status_changed",
      ],
      ocr_status: ["ok", "low_confidence", "failed"],
      report_outcome: ["action_taken", "no_violation", "duplicate"],
      report_reason: ["fake_photos", "misleading_price", "owner_unresponsive", "other"],
      report_status: ["open", "resolved"],
      report_target: ["listing", "owner"],
      review_status: ["pending_stay", "published", "removed"],
      verification_status: ["pending_review", "approved", "rejected"],
      viewing_status: ["requested", "confirmed", "cancelled", "completed", "no_show"],
    },
  },
} as const;
