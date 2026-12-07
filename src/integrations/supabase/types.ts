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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      access_requests: {
        Row: {
          cidade: string | null
          created_at: string
          email: string
          empresa: string
          id: string
          mensagem: string | null
          nome: string
          notas: string | null
          status: string
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          cidade?: string | null
          created_at?: string
          email: string
          empresa: string
          id?: string
          mensagem?: string | null
          nome: string
          notas?: string | null
          status?: string
          updated_at?: string
          whatsapp: string
        }
        Update: {
          cidade?: string | null
          created_at?: string
          email?: string
          empresa?: string
          id?: string
          mensagem?: string | null
          nome?: string
          notas?: string | null
          status?: string
          updated_at?: string
          whatsapp?: string
        }
        Relationships: []
      }
      agency_services: {
        Row: {
          ativo: boolean
          categoria: string | null
          created_at: string
          descricao: string | null
          id: string
          keywords: string[]
          nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          keywords?: string[]
          nome: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          categoria?: string | null
          created_at?: string
          descricao?: string | null
          id?: string
          keywords?: string[]
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      attendants: {
        Row: {
          agent_gender: string
          ativo: boolean
          created_at: string
          criatividade: number
          despedida: string
          id: string
          line: Database["public"]["Enums"]["channel_line"]
          modelo: string
          nome: string
          organization_id: string | null
          palavras_humano: string[]
          persona: string
          saudacao: string
          tom: string
          tts_voice_profile: string
          updated_at: string
          usa_base_descubra: boolean
          usa_base_local: boolean
        }
        ComputedFields: never
        Insert: {
          agent_gender?: string
          ativo?: boolean
          created_at?: string
          criatividade?: number
          despedida?: string
          id?: string
          line?: Database["public"]["Enums"]["channel_line"]
          modelo?: string
          nome: string
          organization_id?: string | null
          palavras_humano?: string[]
          persona?: string
          saudacao?: string
          tom?: string
          tts_voice_profile?: string
          updated_at?: string
          usa_base_descubra?: boolean
          usa_base_local?: boolean
        }
        Update: {
          agent_gender?: string
          ativo?: boolean
          created_at?: string
          criatividade?: number
          despedida?: string
          id?: string
          line?: Database["public"]["Enums"]["channel_line"]
          modelo?: string
          nome?: string
          organization_id?: string | null
          palavras_humano?: string[]
          persona?: string
          saudacao?: string
          tom?: string
          tts_voice_profile?: string
          updated_at?: string
          usa_base_descubra?: boolean
          usa_base_local?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "attendants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_campaigns: {
        Row: {
          audience: string
          body: string
          created_at: string
          created_by: string | null
          extra_phones: string | null
          id: string
          image_path: string | null
          line: Database["public"]["Enums"]["channel_line"]
          organization_id: string | null
          send_mode: string
          sent_fail: number
          sent_ok: number
          sent_skip: number
          status: string
          template_language: string
          template_name: string | null
          template_uses_name: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          body?: string
          created_at?: string
          created_by?: string | null
          extra_phones?: string | null
          id?: string
          image_path?: string | null
          line?: Database["public"]["Enums"]["channel_line"]
          organization_id?: string | null
          send_mode?: string
          sent_fail?: number
          sent_ok?: number
          sent_skip?: number
          status?: string
          template_language?: string
          template_name?: string | null
          template_uses_name?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string
          body?: string
          created_at?: string
          created_by?: string | null
          extra_phones?: string | null
          id?: string
          image_path?: string | null
          line?: Database["public"]["Enums"]["channel_line"]
          organization_id?: string | null
          send_mode?: string
          sent_fail?: number
          sent_ok?: number
          sent_skip?: number
          status?: string
          template_language?: string
          template_name?: string | null
          template_uses_name?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      broadcast_recipients: {
        Row: {
          campaign_id: string
          created_at: string
          error: string | null
          id: string
          phone: string
          sent_at: string | null
          session_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          error?: string | null
          id?: string
          phone: string
          sent_at?: string | null
          session_id?: string | null
          status?: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          error?: string | null
          id?: string
          phone?: string
          sent_at?: string | null
          session_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "broadcast_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcast_recipients_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_posts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          body: string
          created_at: string
          event_starts_at: string | null
          external_id: string | null
          id: string
          image_url: string | null
          link_url: string | null
          metadata: NonNullable<Json>
          source: string
          status: Database["public"]["Enums"]["channel_post_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          body: string
          created_at?: string
          event_starts_at?: string | null
          external_id?: string | null
          id?: string
          image_url?: string | null
          link_url?: string | null
          metadata?: NonNullable<Json>
          source?: string
          status?: Database["public"]["Enums"]["channel_post_status"]
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          body?: string
          created_at?: string
          event_starts_at?: string | null
          external_id?: string | null
          id?: string
          image_url?: string | null
          link_url?: string | null
          metadata?: NonNullable<Json>
          source?: string
          status?: Database["public"]["Enums"]["channel_post_status"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      channel_settings: {
        Row: {
          created_at: string
          horario_atendimento: string
          id: string
          logo_url: string | null
          mensagem_fora_horario: string
          mensagem_humano: string
          organization_id: string | null
          persona_descubra: string
          persona_viagens: string
          singleton: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          horario_atendimento?: string
          id?: string
          logo_url?: string | null
          mensagem_fora_horario?: string
          mensagem_humano?: string
          organization_id?: string | null
          persona_descubra?: string
          persona_viagens?: string
          singleton?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          horario_atendimento?: string
          id?: string
          logo_url?: string | null
          mensagem_fora_horario?: string
          mensagem_humano?: string
          organization_id?: string | null
          persona_descubra?: string
          persona_viagens?: string
          singleton?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fraud_flags: {
        Row: {
          admin_notes: string | null
          card_hash: string | null
          card_masked: string | null
          cpf_hash: string | null
          created_at: string
          created_by: string | null
          document_hash: string | null
          evidence: NonNullable<Json>
          id: string
          notes: string | null
          organization_id: string
          phone_hash: string | null
          reason: string
          revoked_at: string | null
          session_id: string | null
          status: string
          validated_at: string | null
          validated_by: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          card_hash?: string | null
          card_masked?: string | null
          cpf_hash?: string | null
          created_at?: string
          created_by?: string | null
          document_hash?: string | null
          evidence?: NonNullable<Json>
          id?: string
          notes?: string | null
          organization_id: string
          phone_hash?: string | null
          reason: string
          revoked_at?: string | null
          session_id?: string | null
          status?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Update: {
          admin_notes?: string | null
          card_hash?: string | null
          card_masked?: string | null
          cpf_hash?: string | null
          created_at?: string
          created_by?: string | null
          document_hash?: string | null
          evidence?: NonNullable<Json>
          id?: string
          notes?: string | null
          organization_id?: string
          phone_hash?: string | null
          reason?: string
          revoked_at?: string | null
          session_id?: string | null
          status?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fraud_flags_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fraud_flags_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      instagram_events: {
        Row: {
          comment_id: string | null
          created_at: string
          error: string | null
          id: string
          media_id: string | null
          organization_id: string | null
          status: string
          text: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          comment_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          media_id?: string | null
          organization_id?: string | null
          status?: string
          text?: string | null
          username?: string | null
        }
        Update: {
          comment_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          media_id?: string | null
          organization_id?: string | null
          status?: string
          text?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "instagram_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      instagram_oauth_attempts: {
        Row: {
          accounts: NonNullable<Json>
          created_at: string
          error_message: string | null
          expires_at: string
          id: string
          organization_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accounts?: NonNullable<Json>
          created_at?: string
          error_message?: string | null
          expires_at: string
          id: string
          organization_id: string
          status?: string
          user_id: string
        }
        Update: {
          accounts?: NonNullable<Json>
          created_at?: string
          error_message?: string | null
          expires_at?: string
          id?: string
          organization_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "instagram_oauth_attempts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      instagram_settings: {
        Row: {
          access_token: string | null
          comment_replies: string[]
          dm_extra: string | null
          dm_mode: string
          dm_template: string | null
          enabled: boolean
          ig_account_id: string | null
          keywords: string[]
          organization_id: string
          public_reply_mode: string
          reply_any_question: boolean
          trigger_mode: string
          updated_at: string
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          comment_replies?: string[]
          dm_extra?: string | null
          dm_mode?: string
          dm_template?: string | null
          enabled?: boolean
          ig_account_id?: string | null
          keywords?: string[]
          organization_id: string
          public_reply_mode?: string
          reply_any_question?: boolean
          trigger_mode?: string
          updated_at?: string
          whatsapp_number?: string | null
        }
        Update: {
          access_token?: string | null
          comment_replies?: string[]
          dm_extra?: string | null
          dm_mode?: string
          dm_template?: string | null
          enabled?: boolean
          ig_account_id?: string | null
          keywords?: string[]
          organization_id?: string
          public_reply_mode?: string
          reply_any_question?: boolean
          trigger_mode?: string
          updated_at?: string
          whatsapp_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "instagram_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_documents: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          error: string | null
          file_path: string | null
          id: string
          organization_id: string | null
          send_keywords: string[]
          size_bytes: number
          source_type: string
          status: string
          title: string
          updated_at: string
          url: string | null
          whatsapp_caption: string | null
          whatsapp_sendable: boolean
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          created_by?: string | null
          error?: string | null
          file_path?: string | null
          id?: string
          organization_id?: string | null
          send_keywords?: string[]
          size_bytes?: number
          source_type?: string
          status?: string
          title: string
          updated_at?: string
          url?: string | null
          whatsapp_caption?: string | null
          whatsapp_sendable?: boolean
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          error?: string | null
          file_path?: string | null
          id?: string
          organization_id?: string | null
          send_keywords?: string[]
          size_bytes?: number
          source_type?: string
          status?: string
          title?: string
          updated_at?: string
          url?: string | null
          whatsapp_caption?: string | null
          whatsapp_sendable?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_documents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          author: Database["public"]["Enums"]["message_author"]
          created_at: string
          direction: Database["public"]["Enums"]["message_direction"]
          id: string
          metadata: NonNullable<Json>
          session_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          author: Database["public"]["Enums"]["message_author"]
          created_at?: string
          direction: Database["public"]["Enums"]["message_direction"]
          id?: string
          metadata?: NonNullable<Json>
          session_id: string
          text: string
        }
        Update: {
          author?: Database["public"]["Enums"]["message_author"]
          created_at?: string
          direction?: Database["public"]["Enums"]["message_direction"]
          id?: string
          metadata?: NonNullable<Json>
          session_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_ai_settings: {
        Row: {
          ai_provider: string
          api_key: string | null
          credits_blocked_period: string | null
          elevenlabs_api_key: string | null
          elevenlabs_voice_female_id: string | null
          elevenlabs_voice_male_id: string | null
          organization_id: string
          updated_at: string
          use_own_elevenlabs: boolean
          use_own_key: boolean
        }
        ComputedFields: never
        Insert: {
          ai_provider?: string
          api_key?: string | null
          credits_blocked_period?: string | null
          elevenlabs_api_key?: string | null
          elevenlabs_voice_female_id?: string | null
          elevenlabs_voice_male_id?: string | null
          organization_id: string
          updated_at?: string
          use_own_elevenlabs?: boolean
          use_own_key?: boolean
        }
        Update: {
          ai_provider?: string
          api_key?: string | null
          credits_blocked_period?: string | null
          elevenlabs_api_key?: string | null
          elevenlabs_voice_female_id?: string | null
          elevenlabs_voice_male_id?: string | null
          organization_id?: string
          updated_at?: string
          use_own_elevenlabs?: boolean
          use_own_key?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "organization_ai_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_ai_usage: {
        Row: {
          calls: number
          organization_id: string
          period_key: string
        }
        ComputedFields: never
        Insert: {
          calls?: number
          organization_id: string
          period_key: string
        }
        Update: {
          calls?: number
          organization_id?: string
          period_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_ai_usage_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          organization_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_tts_usage: {
        Row: {
          audio_count: number
          characters_used: number
          month_key: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audio_count?: number
          characters_used?: number
          month_key: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          audio_count?: number
          characters_used?: number
          month_key?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_tts_usage_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          access_liberado: boolean
          allow_bot_audio: boolean
          bot_audio_client_default: boolean
          bot_audio_monthly_cap: number | null
          bot_paused_at: string | null
          created_at: string
          id: string
          is_guata: boolean
          name: string
          shield_enabled_at: string | null
          sidebar_preset: string | null
          slug: string
          updated_at: string
          use_descubra_kb: boolean
        }
        ComputedFields: never
        Insert: {
          access_liberado?: boolean
          allow_bot_audio?: boolean
          bot_audio_client_default?: boolean
          bot_audio_monthly_cap?: number | null
          bot_paused_at?: string | null
          created_at?: string
          id?: string
          is_guata?: boolean
          name: string
          shield_enabled_at?: string | null
          sidebar_preset?: string | null
          slug: string
          updated_at?: string
          use_descubra_kb?: boolean
        }
        Update: {
          access_liberado?: boolean
          allow_bot_audio?: boolean
          bot_audio_client_default?: boolean
          bot_audio_monthly_cap?: number | null
          bot_paused_at?: string | null
          created_at?: string
          id?: string
          is_guata?: boolean
          name?: string
          shield_enabled_at?: string | null
          sidebar_preset?: string | null
          slug?: string
          updated_at?: string
          use_descubra_kb?: boolean
        }
        Relationships: []
      }
      passhub_settings: {
        Row: {
          agency_contact_email: string | null
          agency_contact_phone: string | null
          api_key: string | null
          api_key_aereo: string | null
          api_key_hotel: string | null
          api_key_rodoviario: string | null
          api_key_seguro: string | null
          auto_payment: boolean
          auto_search: boolean
          created_at: string
          enabled: boolean
          mod_aereo: boolean
          mod_hotel: boolean
          mod_rodoviario: boolean
          mod_seguro: boolean
          organization_id: string
          quote_validity_minutes: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          agency_contact_email?: string | null
          agency_contact_phone?: string | null
          api_key?: string | null
          api_key_aereo?: string | null
          api_key_hotel?: string | null
          api_key_rodoviario?: string | null
          api_key_seguro?: string | null
          auto_payment?: boolean
          auto_search?: boolean
          created_at?: string
          enabled?: boolean
          mod_aereo?: boolean
          mod_hotel?: boolean
          mod_rodoviario?: boolean
          mod_seguro?: boolean
          organization_id: string
          quote_validity_minutes?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          agency_contact_email?: string | null
          agency_contact_phone?: string | null
          api_key?: string | null
          api_key_aereo?: string | null
          api_key_hotel?: string | null
          api_key_rodoviario?: string | null
          api_key_seguro?: string | null
          auto_payment?: boolean
          auto_search?: boolean
          created_at?: string
          enabled?: boolean
          mod_aereo?: boolean
          mod_hotel?: boolean
          mod_rodoviario?: boolean
          mod_seguro?: boolean
          organization_id?: string
          quote_validity_minutes?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "passhub_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_ai_policy: {
        Row: {
          channel_api_key: string | null
          credits_blocked_period: string | null
          id: number
          reply_cap: number | null
          sidebar_preset: string
        }
        ComputedFields: never
        Insert: {
          channel_api_key?: string | null
          credits_blocked_period?: string | null
          id: number
          reply_cap?: number | null
          sidebar_preset?: string
        }
        Update: {
          channel_api_key?: string | null
          credits_blocked_period?: string | null
          id?: number
          reply_cap?: number | null
          sidebar_preset?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active_organization_id: string | null
          created_at: string
          email: string
          id: string
          must_change_password: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_organization_id?: string | null
          created_at?: string
          email: string
          id: string
          must_change_password?: boolean
          name?: string
          updated_at?: string
        }
        Update: {
          active_organization_id?: string | null
          created_at?: string
          email?: string
          id?: string
          must_change_password?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_active_organization_id_fkey"
            columns: ["active_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      quick_replies: {
        Row: {
          body: string
          created_at: string
          id: string
          organization_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          organization_id: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          organization_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "quick_replies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          archived_at: string | null
          assigned_to: string | null
          contact_name: string | null
          created_at: string
          dossie: Json | null
          dossie_at: string | null
          id: string
          intake_data: NonNullable<Json>
          intake_state: string | null
          last_message_at: string
          line: Database["public"]["Enums"]["channel_line"]
          mode: Database["public"]["Enums"]["session_mode"]
          organization_id: string | null
          phone: string
          staff_seen_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          assigned_to?: string | null
          contact_name?: string | null
          created_at?: string
          dossie?: Json | null
          dossie_at?: string | null
          id?: string
          intake_data?: NonNullable<Json>
          intake_state?: string | null
          last_message_at?: string
          line: Database["public"]["Enums"]["channel_line"]
          mode?: Database["public"]["Enums"]["session_mode"]
          organization_id?: string | null
          phone: string
          staff_seen_at?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          assigned_to?: string | null
          contact_name?: string | null
          created_at?: string
          dossie?: Json | null
          dossie_at?: string | null
          id?: string
          intake_data?: NonNullable<Json>
          intake_state?: string | null
          last_message_at?: string
          line?: Database["public"]["Enums"]["channel_line"]
          mode?: Database["public"]["Enums"]["session_mode"]
          organization_id?: string | null
          phone?: string
          staff_seen_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      travel_intake: {
        Row: {
          adultos: number | null
          assigned_to: string | null
          created_at: string
          criancas: number | null
          data_ida: string | null
          data_volta: string | null
          destino: string | null
          id: string
          orcamento_brl: number | null
          origem: string | null
          preferencias: NonNullable<Json>
          protocol: string
          session_id: string
          staff_seen_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adultos?: number | null
          assigned_to?: string | null
          created_at?: string
          criancas?: number | null
          data_ida?: string | null
          data_volta?: string | null
          destino?: string | null
          id?: string
          orcamento_brl?: number | null
          origem?: string | null
          preferencias?: NonNullable<Json>
          protocol: string
          session_id: string
          staff_seen_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          adultos?: number | null
          assigned_to?: string | null
          created_at?: string
          criancas?: number | null
          data_ida?: string | null
          data_volta?: string | null
          destino?: string | null
          id?: string
          orcamento_brl?: number | null
          origem?: string | null
          preferencias?: NonNullable<Json>
          protocol?: string
          session_id?: string
          staff_seen_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "travel_intake_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_channels: {
        Row: {
          access_token: string | null
          coexistence_meta: NonNullable<Json>
          created_at: string
          id: string
          is_active: boolean
          label: string
          line: Database["public"]["Enums"]["channel_line"]
          organization_id: string
          phone_number_id: string | null
          updated_at: string
          waba_id: string | null
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          coexistence_meta?: NonNullable<Json>
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          line: Database["public"]["Enums"]["channel_line"]
          organization_id: string
          phone_number_id?: string | null
          updated_at?: string
          waba_id?: string | null
        }
        Update: {
          access_token?: string | null
          coexistence_meta?: NonNullable<Json>
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          line?: Database["public"]["Enums"]["channel_line"]
          organization_id?: string
          phone_number_id?: string | null
          updated_at?: string
          waba_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_channels_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_deliveries: {
        Row: {
          created_at: string
          error: string | null
          event_kind: string
          id: string
          line: string | null
          message_ids: string[]
          payload: NonNullable<Json>
          phone_number_id: string | null
          processed: boolean
          signature_header: string | null
          signature_ok: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          event_kind?: string
          id?: string
          line?: string | null
          message_ids?: string[]
          payload?: NonNullable<Json>
          phone_number_id?: string | null
          processed?: boolean
          signature_header?: string | null
          signature_ok?: boolean
        }
        Update: {
          created_at?: string
          error?: string | null
          event_kind?: string
          id?: string
          line?: string | null
          message_ids?: string[]
          payload?: NonNullable<Json>
          phone_number_id?: string | null
          processed?: boolean
          signature_header?: string | null
          signature_ok?: boolean
        }
        Relationships: []
      }
      whatsapp_processed_messages: {
        Row: {
          created_at: string
          message_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message_id: string
        }
        Update: {
          created_at?: string
          message_id?: string
        }
        Relationships: []
      }
      whatsapp_templates: {
        Row: {
          body_text: string
          category: string
          components: NonNullable<Json>
          created_at: string
          id: string
          language: string
          meta_template_id: string | null
          name: string
          organization_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body_text?: string
          category?: string
          components?: NonNullable<Json>
          created_at?: string
          id?: string
          language?: string
          meta_template_id?: string | null
          name: string
          organization_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          body_text?: string
          category?: string
          components?: NonNullable<Json>
          created_at?: string
          id?: string
          language?: string
          meta_template_id?: string | null
          name?: string
          organization_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      generate_protocol: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _uid: string }; Returns: boolean }
      user_can_manage_org_whatsapp: {
        Args: { _org_id: string; _uid: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "consultor"
      channel_line: "descubra" | "viagens"
      channel_post_status: "rascunho" | "aprovado" | "publicado" | "arquivado"
      message_author: "user" | "bot" | "agent" | "system"
      message_direction: "in" | "out"
      session_mode: "bot" | "humano" | "triagem" | "aguardando"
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
    Enums: {
      app_role: ["admin", "consultor"],
      channel_line: ["descubra", "viagens"],
      channel_post_status: ["rascunho", "aprovado", "publicado", "arquivado"],
      message_author: ["user", "bot", "agent", "system"],
      message_direction: ["in", "out"],
      session_mode: ["bot", "humano", "triagem", "aguardando"],
    },
  },
} as const
