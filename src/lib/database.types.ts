// Generated from the Supabase project (nwsfnjmthahspsezvhxf) via the MCP type generator.
// Regenerate after every migration: the shape here must match supabase/migrations/.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      add_ons: {
        Row: {
          active: boolean
          at_actuals: boolean
          created_at: string
          created_by: string | null
          id: number
          name: string
          rate_paise: number
          sort_order: number
          unit: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          at_actuals?: boolean
          created_at?: string
          created_by?: string | null
          id?: never
          name: string
          rate_paise?: number
          sort_order?: number
          unit: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          at_actuals?: boolean
          created_at?: string
          created_by?: string | null
          id?: never
          name?: string
          rate_paise?: number
          sort_order?: number
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "add_ons_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      app_users: {
        Row: {
          active: boolean
          created_at: string
          email: string
          full_name: string
          id: string
          mobile: string | null
          must_change_password: boolean
          totp_enabled: boolean
          updated_at: string
          user_login: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          full_name: string
          id: string
          mobile?: string | null
          must_change_password?: boolean
          totp_enabled?: boolean
          updated_at?: string
          user_login: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          mobile?: string | null
          must_change_password?: boolean
          totp_enabled?: boolean
          updated_at?: string
          user_login?: string
        }
        Relationships: []
      }
      asset_number_counters: {
        Row: {
          id: number
          next_number: number
        }
        Insert: {
          id?: number
          next_number?: number
        }
        Update: {
          id?: number
          next_number?: number
        }
        Relationships: []
      }
      assets: {
        Row: {
          active: boolean
          asset_tag: string
          category: string
          condition: string
          created_at: string
          created_by: string | null
          id: number
          location: string | null
          name: string
          next_service_due: string | null
          notes: string | null
          photo_path: string | null
          purchase_bill_path: string | null
          purchase_date: string | null
          purchase_value_paise: number | null
          quantity: number
          serial_number: string | null
          tracking_mode: string
          updated_at: string
          vendor: string | null
          warranty_end: string | null
        }
        Insert: {
          active?: boolean
          asset_tag: string
          category: string
          condition?: string
          created_at?: string
          created_by?: string | null
          id?: never
          location?: string | null
          name: string
          next_service_due?: string | null
          notes?: string | null
          photo_path?: string | null
          purchase_bill_path?: string | null
          purchase_date?: string | null
          purchase_value_paise?: number | null
          quantity?: number
          serial_number?: string | null
          tracking_mode?: string
          updated_at?: string
          vendor?: string | null
          warranty_end?: string | null
        }
        Update: {
          active?: boolean
          asset_tag?: string
          category?: string
          condition?: string
          created_at?: string
          created_by?: string | null
          id?: never
          location?: string | null
          name?: string
          next_service_due?: string | null
          notes?: string | null
          photo_path?: string | null
          purchase_bill_path?: string | null
          purchase_date?: string | null
          purchase_value_paise?: number | null
          quantity?: number
          serial_number?: string | null
          tracking_mode?: string
          updated_at?: string
          vendor?: string | null
          warranty_end?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          at: string
          entity: string
          entity_id: string | null
          id: number
          new_value: Json | null
          old_value: Json | null
          user_id: string | null
        }
        Insert: {
          action: string
          at?: string
          entity: string
          entity_id?: string | null
          id?: never
          new_value?: Json | null
          old_value?: Json | null
          user_id?: string | null
        }
        Update: {
          action?: string
          at?: string
          entity?: string
          entity_id?: string | null
          id?: never
          new_value?: Json | null
          old_value?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      booking_number_counters: {
        Row: {
          next_number: number
          year: string
        }
        Insert: {
          next_number?: number
          year: string
        }
        Update: {
          next_number?: number
          year?: string
        }
        Relationships: []
      }
      booking_sets: {
        Row: {
          blocks: boolean
          booking_id: number | null
          created_at: string
          created_by: string | null
          id: number
          kind: string
          period: unknown
          reason: string | null
          set_id: number
        }
        Insert: {
          blocks?: boolean
          booking_id?: number | null
          created_at?: string
          created_by?: string | null
          id?: never
          kind?: string
          period: unknown
          reason?: string | null
          set_id: number
        }
        Update: {
          blocks?: boolean
          booking_id?: number | null
          created_at?: string
          created_by?: string | null
          id?: never
          kind?: string
          period?: unknown
          reason?: string | null
          set_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_sets_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_sets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_sets_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "sets"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_time_events: {
        Row: {
          at: string
          booking_id: number
          created_at: string
          created_by: string | null
          event_type: string
          id: number
          previous_at: string | null
          reason: string | null
        }
        Insert: {
          at: string
          booking_id: number
          created_at?: string
          created_by?: string | null
          event_type: string
          id?: never
          previous_at?: string | null
          reason?: string | null
        }
        Update: {
          at?: string
          booking_id?: number
          created_at?: string
          created_by?: string | null
          event_type?: string
          id?: never
          previous_at?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "booking_time_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_time_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          alcohol: boolean
          booking_no: string
          call_minutes: number
          cancelled_reason: string | null
          client_id: number
          created_at: string
          created_by: string | null
          crew_size: number | null
          electricity_needed: boolean
          electricity_notes: string | null
          ends_at: string
          equipment_notes: string | null
          food_on_set: boolean
          green_room: boolean
          hold_expires_at: string | null
          id: number
          live_animals: boolean
          notes: string | null
          people_on_set: number | null
          pricing_snapshot: Json | null
          shoot_type: string
          show_discount_on_pdf: boolean | null
          smoke_haze: boolean
          starts_at: string
          status: string
          timer_ended_at: string | null
          timer_started_at: string | null
          updated_at: string
        }
        Insert: {
          alcohol?: boolean
          booking_no: string
          call_minutes?: number
          cancelled_reason?: string | null
          client_id: number
          created_at?: string
          created_by?: string | null
          crew_size?: number | null
          electricity_needed?: boolean
          electricity_notes?: string | null
          ends_at: string
          equipment_notes?: string | null
          food_on_set?: boolean
          green_room?: boolean
          hold_expires_at?: string | null
          id?: never
          live_animals?: boolean
          notes?: string | null
          people_on_set?: number | null
          pricing_snapshot?: Json | null
          shoot_type: string
          show_discount_on_pdf?: boolean | null
          smoke_haze?: boolean
          starts_at: string
          status?: string
          timer_ended_at?: string | null
          timer_started_at?: string | null
          updated_at?: string
        }
        Update: {
          alcohol?: boolean
          booking_no?: string
          call_minutes?: number
          cancelled_reason?: string | null
          client_id?: number
          created_at?: string
          created_by?: string | null
          crew_size?: number | null
          electricity_needed?: boolean
          electricity_notes?: string | null
          ends_at?: string
          equipment_notes?: string | null
          food_on_set?: boolean
          green_room?: boolean
          hold_expires_at?: string | null
          id?: never
          live_animals?: boolean
          notes?: string | null
          people_on_set?: number | null
          pricing_snapshot?: Json | null
          shoot_type?: string
          show_discount_on_pdf?: boolean | null
          smoke_haze?: boolean
          starts_at?: string
          status?: string
          timer_ended_at?: string | null
          timer_started_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          active: boolean
          address: string | null
          client_type: string
          company_name: string | null
          contact_name: string
          created_at: string
          created_by: string | null
          email: string | null
          gstin: string | null
          id: number
          mobile: string
          pan: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          address?: string | null
          client_type: string
          company_name?: string | null
          contact_name: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          gstin?: string | null
          id?: never
          mobile: string
          pan?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          client_type?: string
          company_name?: string | null
          contact_name?: string
          created_at?: string
          created_by?: string | null
          email?: string | null
          gstin?: string | null
          id?: never
          mobile?: string
          pan?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_number_counters: {
        Row: {
          next_number: number
          year: string
        }
        Insert: {
          next_number?: number
          year: string
        }
        Update: {
          next_number?: number
          year?: string
        }
        Relationships: []
      }
      contract_templates: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: number
          is_current: boolean
          shoot_type: string
          title: string
          version: number
        }
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: never
          is_current?: boolean
          shoot_type: string
          title: string
          version: number
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: never
          is_current?: boolean
          shoot_type?: string
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "contract_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          booking_id: number
          contract_no: string
          created_at: string
          created_by: string | null
          frozen_body: string
          id: number
          merge_data: Json
          sent_at: string | null
          sent_by: string | null
          signed_at: string | null
          signed_by_name: string | null
          signed_scan_path: string | null
          status: string
          template_id: number
          updated_at: string
          void_reason: string | null
          voided_by: string | null
          waived_by: string | null
          waived_reason: string | null
        }
        Insert: {
          booking_id: number
          contract_no: string
          created_at?: string
          created_by?: string | null
          frozen_body: string
          id?: never
          merge_data: Json
          sent_at?: string | null
          sent_by?: string | null
          signed_at?: string | null
          signed_by_name?: string | null
          signed_scan_path?: string | null
          status?: string
          template_id: number
          updated_at?: string
          void_reason?: string | null
          voided_by?: string | null
          waived_by?: string | null
          waived_reason?: string | null
        }
        Update: {
          booking_id?: number
          contract_no?: string
          created_at?: string
          created_by?: string | null
          frozen_body?: string
          id?: never
          merge_data?: Json
          sent_at?: string | null
          sent_by?: string | null
          signed_at?: string | null
          signed_by_name?: string | null
          signed_scan_path?: string | null
          status?: string
          template_id?: number
          updated_at?: string
          void_reason?: string | null
          voided_by?: string | null
          waived_by?: string | null
          waived_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contracts_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "contract_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_voided_by_fkey"
            columns: ["voided_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_waived_by_fkey"
            columns: ["waived_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_templates: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: number
          name: string
          percent: number
          sort_order: number
          threshold: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: never
          name: string
          percent: number
          sort_order?: number
          threshold: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: never
          name?: string
          percent?: number
          sort_order?: number
          threshold?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discount_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      document_series: {
        Row: {
          doc_type: string
          first_issued: boolean
          fy: string
          next_number: number
          prefix: string
        }
        Insert: {
          doc_type: string
          first_issued?: boolean
          fy: string
          next_number?: number
          prefix: string
        }
        Update: {
          doc_type?: string
          first_issued?: boolean
          fy?: string
          next_number?: number
          prefix?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          approved_by: string | null
          booking_id: number
          cancelled_reason: string | null
          client_id: number
          client_snapshot: Json
          created_at: string
          created_by: string | null
          doc_number: string | null
          doc_type: string
          fy: string | null
          gst: Json
          id: number
          issued_at: string | null
          line_edits: Json
          lines: Json
          notes: string | null
          round_off_paise: number
          sent_at: string | null
          sent_channel: string | null
          status: string
          supersedes_document_id: number | null
          taxable_paise: number
          total_paise: number
          updated_at: string
        }
        Insert: {
          approved_by?: string | null
          booking_id: number
          cancelled_reason?: string | null
          client_id: number
          client_snapshot: Json
          created_at?: string
          created_by?: string | null
          doc_number?: string | null
          doc_type: string
          fy?: string | null
          gst: Json
          id?: never
          issued_at?: string | null
          line_edits?: Json
          lines: Json
          notes?: string | null
          round_off_paise?: number
          sent_at?: string | null
          sent_channel?: string | null
          status?: string
          supersedes_document_id?: number | null
          taxable_paise: number
          total_paise: number
          updated_at?: string
        }
        Update: {
          approved_by?: string | null
          booking_id?: number
          cancelled_reason?: string | null
          client_id?: number
          client_snapshot?: Json
          created_at?: string
          created_by?: string | null
          doc_number?: string | null
          doc_type?: string
          fy?: string | null
          gst?: Json
          id?: never
          issued_at?: string | null
          line_edits?: Json
          lines?: Json
          notes?: string | null
          round_off_paise?: number
          sent_at?: string | null
          sent_channel?: string | null
          status?: string
          supersedes_document_id?: number | null
          taxable_paise?: number
          total_paise?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_supersedes_document_id_fkey"
            columns: ["supersedes_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          active: boolean
          amount_paise: number
          bill_note: string | null
          category: string
          confirmed: boolean
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          expense_date: string
          gst_paise: number
          id: number
          is_capital: boolean
          maintenance_ticket_id: number | null
          paid_by: string | null
          payee: string
          payment_mode: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          amount_paise: number
          bill_note?: string | null
          category: string
          confirmed?: boolean
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          expense_date: string
          gst_paise?: number
          id?: never
          is_capital?: boolean
          maintenance_ticket_id?: number | null
          paid_by?: string | null
          payee: string
          payment_mode: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount_paise?: number
          bill_note?: string | null
          category?: string
          confirmed?: boolean
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          expense_date?: string
          gst_paise?: number
          id?: never
          is_capital?: boolean
          maintenance_ticket_id?: number | null
          paid_by?: string | null
          payee?: string
          payment_mode?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_activities: {
        Row: {
          body: string | null
          created_at: string
          created_by: string | null
          id: number
          kind: string
          lead_id: number
        }
        Insert: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          id?: never
          kind: string
          lead_id: number
        }
        Update: {
          body?: string | null
          created_at?: string
          created_by?: string | null
          id?: never
          kind?: string
          lead_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "lead_activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          active: boolean
          assigned_to: string | null
          company: string | null
          converted_booking_id: number | null
          converted_client_id: number | null
          created_at: string
          created_by: string | null
          email: string | null
          follow_up_note: string | null
          id: number
          instagram_handle: string | null
          lead_notes: string | null
          lost_reason: string | null
          name: string
          next_follow_up_at: string | null
          phone: string | null
          referrer_name: string | null
          rough_dates: string | null
          shoot_type_interest: string | null
          source: string
          status: string
          studio_pdf_sent_at: string | null
          studio_pdf_sent_channel: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          assigned_to?: string | null
          company?: string | null
          converted_booking_id?: number | null
          converted_client_id?: number | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          follow_up_note?: string | null
          id?: never
          instagram_handle?: string | null
          lead_notes?: string | null
          lost_reason?: string | null
          name: string
          next_follow_up_at?: string | null
          phone?: string | null
          referrer_name?: string | null
          rough_dates?: string | null
          shoot_type_interest?: string | null
          source: string
          status?: string
          studio_pdf_sent_at?: string | null
          studio_pdf_sent_channel?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          assigned_to?: string | null
          company?: string | null
          converted_booking_id?: number | null
          converted_client_id?: number | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          follow_up_note?: string | null
          id?: never
          instagram_handle?: string | null
          lead_notes?: string | null
          lost_reason?: string | null
          name?: string
          next_follow_up_at?: string | null
          phone?: string | null
          referrer_name?: string | null
          rough_dates?: string | null
          shoot_type_interest?: string | null
          source?: string
          status?: string
          studio_pdf_sent_at?: string | null
          studio_pdf_sent_channel?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_converted_booking_id_fkey"
            columns: ["converted_booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_converted_client_id_fkey"
            columns: ["converted_client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          at: string
          id: number
          ip: string | null
          success: boolean
          user_login: string
        }
        Insert: {
          at?: string
          id?: never
          ip?: string | null
          success: boolean
          user_login: string
        }
        Update: {
          at?: string
          id?: never
          ip?: string | null
          success?: boolean
          user_login?: string
        }
        Relationships: []
      }
      maintenance_number_counters: {
        Row: {
          next_number: number
          year: string
        }
        Insert: {
          next_number?: number
          year: string
        }
        Update: {
          next_number?: number
          year?: string
        }
        Relationships: []
      }
      maintenance_ticket_events: {
        Row: {
          created_at: string
          created_by: string | null
          from_status: string | null
          id: number
          note: string | null
          ticket_id: number
          to_status: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          from_status?: string | null
          id?: never
          note?: string | null
          ticket_id: number
          to_status: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_status?: string | null
          id?: never
          note?: string | null
          ticket_id?: number
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_ticket_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_ticket_events_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "maintenance_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_tickets: {
        Row: {
          asset_id: number | null
          bill_path: string | null
          block_period: unknown
          block_set_ids: number[] | null
          cost_estimate_paise: number | null
          created_at: string
          created_by: string | null
          description: string | null
          expected_date: string | null
          expense_id: number | null
          final_cost_paise: number | null
          id: number
          photo_paths: Json
          priority: string
          related_booking_id: number | null
          status: string
          ticket_no: string
          title: string
          trigger: string
          updated_at: string
          vendor_id: number | null
        }
        Insert: {
          asset_id?: number | null
          bill_path?: string | null
          block_period?: unknown
          block_set_ids?: number[] | null
          cost_estimate_paise?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          expected_date?: string | null
          expense_id?: number | null
          final_cost_paise?: number | null
          id?: never
          photo_paths?: Json
          priority: string
          related_booking_id?: number | null
          status?: string
          ticket_no: string
          title: string
          trigger: string
          updated_at?: string
          vendor_id?: number | null
        }
        Update: {
          asset_id?: number | null
          bill_path?: string | null
          block_period?: unknown
          block_set_ids?: number[] | null
          cost_estimate_paise?: number | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          expected_date?: string | null
          expense_id?: number | null
          final_cost_paise?: number | null
          id?: never
          photo_paths?: Json
          priority?: string
          related_booking_id?: number | null
          status?: string
          ticket_no?: string
          title?: string
          trigger?: string
          updated_at?: string
          vendor_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_tickets_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_tickets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_tickets_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_tickets_related_booking_id_fkey"
            columns: ["related_booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_tickets_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      message_log: {
        Row: {
          body: string | null
          category: string
          channel: string
          created_at: string
          id: number
          recipient: string
          related_link: string | null
          status: string
          subject: string
        }
        Insert: {
          body?: string | null
          category: string
          channel: string
          created_at?: string
          id?: never
          recipient: string
          related_link?: string | null
          status?: string
          subject: string
        }
        Update: {
          body?: string | null
          category?: string
          channel?: string
          created_at?: string
          id?: never
          recipient?: string
          related_link?: string | null
          status?: string
          subject?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          category: string
          created_at: string
          id: number
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          category: string
          created_at?: string
          id?: never
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          category?: string
          created_at?: string
          id?: never
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      password_resets: {
        Row: {
          action_link: string | null
          expires_at: string
          id: number
          ip: string | null
          requested_at: string
          used_at: string | null
          user_id: string | null
          user_login: string
        }
        Insert: {
          action_link?: string | null
          expires_at: string
          id?: never
          ip?: string | null
          requested_at?: string
          used_at?: string | null
          user_id?: string | null
          user_login: string
        }
        Update: {
          action_link?: string | null
          expires_at?: string
          id?: never
          ip?: string | null
          requested_at?: string
          used_at?: string | null
          user_id?: string | null
          user_login?: string
        }
        Relationships: [
          {
            foreignKeyName: "password_resets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_paise: number
          booking_id: number
          cash_limit_overridden: boolean
          created_at: string
          created_by: string | null
          document_id: number
          id: number
          mode: string
          payment_date: string
          proof_note: string | null
          reference: string | null
          reversed_at: string | null
          reversed_by: string | null
          reversed_reason: string | null
          status: string
          tds_paise: number
          updated_at: string
        }
        Insert: {
          amount_paise: number
          booking_id: number
          cash_limit_overridden?: boolean
          created_at?: string
          created_by?: string | null
          document_id: number
          id?: never
          mode: string
          payment_date: string
          proof_note?: string | null
          reference?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          reversed_reason?: string | null
          status?: string
          tds_paise?: number
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          booking_id?: number
          cash_limit_overridden?: boolean
          created_at?: string
          created_by?: string | null
          document_id?: number
          id?: never
          mode?: string
          payment_date?: string
          proof_note?: string | null
          reference?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          reversed_reason?: string | null
          status?: string
          tds_paise?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_reversed_by_fkey"
            columns: ["reversed_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      permits: {
        Row: {
          booking_id: number
          created_at: string
          created_by: string | null
          document_path: string | null
          id: number
          needed: string
          note: string | null
          permit_type: string
          reference_no: string | null
          responsible: string
          status: string
          updated_at: string
          valid_till: string | null
        }
        Insert: {
          booking_id: number
          created_at?: string
          created_by?: string | null
          document_path?: string | null
          id?: never
          needed?: string
          note?: string | null
          permit_type: string
          reference_no?: string | null
          responsible?: string
          status?: string
          updated_at?: string
          valid_till?: string | null
        }
        Update: {
          booking_id?: number
          created_at?: string
          created_by?: string | null
          document_path?: string | null
          id?: never
          needed?: string
          note?: string | null
          permit_type?: string
          reference_no?: string | null
          responsible?: string
          status?: string
          updated_at?: string
          valid_till?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "permits_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "permits_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_field_visibility: {
        Row: {
          field_key: string
          profile_id: number
          visibility: string
        }
        Insert: {
          field_key: string
          profile_id: number
          visibility: string
        }
        Update: {
          field_key?: string
          profile_id?: number
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_field_visibility_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_permissions: {
        Row: {
          can_create: boolean
          can_delete: boolean
          can_read: boolean
          can_update: boolean
          module: string
          profile_id: number
        }
        Insert: {
          can_create?: boolean
          can_delete?: boolean
          can_read?: boolean
          can_update?: boolean
          module: string
          profile_id: number
        }
        Update: {
          can_create?: boolean
          can_delete?: boolean
          can_read?: boolean
          can_update?: boolean
          module?: string
          profile_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "profile_permissions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          built_in: boolean
          created_at: string
          id: number
          name: string
        }
        Insert: {
          active?: boolean
          built_in?: boolean
          created_at?: string
          id?: never
          name: string
        }
        Update: {
          active?: boolean
          built_in?: boolean
          created_at?: string
          id?: never
          name?: string
        }
        Relationships: []
      }
      rate_card_tiers: {
        Row: {
          hours: number
          id: number
          rate_card_id: number
          rate_stills_paise: number
          rate_video_paise: number
          sort_order: number
        }
        Insert: {
          hours: number
          id?: never
          rate_card_id: number
          rate_stills_paise: number
          rate_video_paise: number
          sort_order?: number
        }
        Update: {
          hours?: number
          id?: never
          rate_card_id?: number
          rate_stills_paise?: number
          rate_video_paise?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "rate_card_tiers_rate_card_id_fkey"
            columns: ["rate_card_id"]
            isOneToOne: false
            referencedRelation: "rate_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_cards: {
        Row: {
          created_at: string
          created_by: string | null
          effective_from: string
          id: number
          notes: Json
          overtime_rate_stills_paise: number
          overtime_rate_video_paise: number
          title: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_from: string
          id?: never
          notes?: Json
          overtime_rate_stills_paise: number
          overtime_rate_video_paise: number
          title?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: never
          notes?: Json
          overtime_rate_stills_paise?: number
          overtime_rate_video_paise?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rate_cards_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      sets: {
        Row: {
          active: boolean
          bookable: boolean
          id: number
          name: string
          sort_order: number
        }
        Insert: {
          active?: boolean
          bookable?: boolean
          id?: never
          name: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          bookable?: boolean
          id?: never
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_profiles: {
        Row: {
          profile_id: number
          user_id: string
        }
        Insert: {
          profile_id: number
          user_id: string
        }
        Update: {
          profile_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_profiles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      vendors: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          email: string | null
          gstin: string | null
          id: number
          name: string
          phone: string | null
          trade: string | null
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          email?: string | null
          gstin?: string | null
          id?: never
          name: string
          phone?: string | null
          trade?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          email?: string | null
          gstin?: string | null
          id?: never
          name?: string
          phone?: string | null
          trade?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendors_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      clear_must_change_password: { Args: never; Returns: undefined }
      correct_shoot_time: {
        Args: {
          p_booking_id: number
          p_field: string
          p_new_time: string
          p_reason: string
        }
        Returns: undefined
      }
      create_asset: {
        Args: {
          p_category: string
          p_condition?: string
          p_location?: string
          p_name: string
          p_notes?: string
          p_purchase_date?: string
          p_purchase_value_paise?: number
          p_quantity?: number
          p_serial_number?: string
          p_tracking_mode?: string
          p_vendor?: string
          p_warranty_end?: string
        }
        Returns: number
      }
      create_booking: {
        Args: {
          p_alcohol?: boolean
          p_block_remaining_sets?: boolean
          p_call_minutes: number
          p_client_id: number
          p_crew_size?: number
          p_electricity_needed?: boolean
          p_electricity_notes?: string
          p_ends_at: string
          p_equipment_notes?: string
          p_food_on_set?: boolean
          p_green_room?: boolean
          p_live_animals?: boolean
          p_notes?: string
          p_people_on_set?: number
          p_set_ids: number[]
          p_shoot_type: string
          p_smoke_haze?: boolean
          p_starts_at: string
          p_status: string
        }
        Returns: {
          booking_no: string
          id: number
        }[]
      }
      create_contract_draft: {
        Args: {
          p_booking_id: number
          p_frozen_body: string
          p_merge_data: Json
          p_template_id: number
        }
        Returns: number
      }
      create_maintenance_ticket: {
        Args: {
          p_asset_id?: number
          p_block_ends_at?: string
          p_block_set_ids?: number[]
          p_block_starts_at?: string
          p_description?: string
          p_priority: string
          p_related_booking_id?: number
          p_title: string
          p_trigger: string
        }
        Returns: number
      }
      insert_invoice_draft: {
        Args: {
          p_booking_id: number
          p_client_id: number
          p_client_snapshot: Json
          p_doc_type: string
          p_gst: Json
          p_lines: Json
          p_notes: string
          p_round_off_paise: number
          p_taxable_paise: number
          p_total_paise: number
        }
        Returns: number
      }
      issue_document: {
        Args: { p_document_id: number }
        Returns: {
          doc_number: string
          issued_at: string
        }[]
      }
      record_payment: {
        Args: {
          p_amount_paise: number
          p_document_id: number
          p_mode: string
          p_override_cash_limit?: boolean
          p_payment_date: string
          p_proof_note?: string
          p_reference?: string
          p_tds_paise?: number
        }
        Returns: number
      }
      record_timer_start: { Args: { p_booking_id: number }; Returns: undefined }
      record_timer_stop: { Args: { p_booking_id: number }; Returns: undefined }
      reverse_payment: {
        Args: { p_payment_id: number; p_reason: string }
        Returns: undefined
      }
      set_booking_status: {
        Args: {
          p_booking_id: number
          p_cancelled_reason?: string
          p_status: string
        }
        Returns: undefined
      }
      set_cheque_status: {
        Args: { p_payment_id: number; p_status: string }
        Returns: undefined
      }
      set_ticket_status: {
        Args: {
          p_bill_path?: string
          p_cost_estimate_paise?: number
          p_expected_date?: string
          p_final_cost_paise?: number
          p_note?: string
          p_status: string
          p_ticket_id: number
          p_vendor_id?: number
        }
        Returns: number
      }
      update_booking_sets: {
        Args: {
          p_booking_id: number
          p_call_minutes: number
          p_ends_at: string
          p_set_ids: number[]
          p_starts_at: string
        }
        Returns: undefined
      }
      set_totp_enabled: { Args: { v: boolean }; Returns: undefined }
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

export const Constants = {
  public: {
    Enums: {},
  },
} as const
