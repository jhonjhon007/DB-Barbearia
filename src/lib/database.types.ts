// Gerado a partir do banco Supabase (projeto pijzeapyunqicibjxxjj). Não editar à mão:
// regenerar após cada migration.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      appointment_payments: {
        Row: {
          amount_cents: number
          appointment_id: string
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          payment_method_id: string | null
        }
        Insert: {
          amount_cents: number
          appointment_id: string
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          payment_method_id?: string | null
        }
        Update: {
          amount_cents?: number
          appointment_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          payment_method_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointment_payments_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_payments_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          cancel_reason: string | null
          canceled_at: string | null
          completed_at: string | null
          confirmed_at: string | null
          created_at: string
          customer_id: string
          ends_at: string
          id: string
          notes: string | null
          occupied_until: string
          price_cents: number
          professional_id: string
          service_id: string
          service_name: string
          source: Database["public"]["Enums"]["appointment_source"]
          starts_at: string
          status: Database["public"]["Enums"]["appointment_status"]
          updated_at: string
        }
        // ends_at, occupied_until, service_name, price_cents e professional_id
        // são preenchidos pelo gatilho appointments_before_write.
        Insert: {
          cancel_reason?: string | null
          canceled_at?: string | null
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          customer_id: string
          ends_at?: string | null
          id?: string
          notes?: string | null
          occupied_until?: string | null
          price_cents?: number | null
          professional_id?: string | null
          service_id: string
          service_name?: string
          source?: Database["public"]["Enums"]["appointment_source"]
          starts_at: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          canceled_at?: string | null
          completed_at?: string | null
          confirmed_at?: string | null
          created_at?: string
          customer_id?: string
          ends_at?: string
          id?: string
          notes?: string | null
          occupied_until?: string
          price_cents?: number
          professional_id?: string
          service_id?: string
          service_name?: string
          source?: Database["public"]["Enums"]["appointment_source"]
          starts_at?: string
          status?: Database["public"]["Enums"]["appointment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor: string | null
          changed_fields: string[] | null
          created_at: string
          entity: string
          entity_id: string | null
          id: number
        }
        Insert: {
          action: string
          actor?: string | null
          changed_fields?: string[] | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: never
        }
        Update: {
          action?: string
          actor?: string | null
          changed_fields?: string[] | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: never
        }
        Relationships: []
      }
      barbershop_settings: {
        Row: {
          about_text: string | null
          about_title: string | null
          address_line: string | null
          booking_enabled: boolean
          buffer_minutes: number
          cancellation_policy: string | null
          demo_mode: boolean
          city: string | null
          country: string | null
          description: string | null
          email: string | null
          hero_image_path: string | null
          hero_subtitle: string | null
          hero_title: string | null
          id: number
          instagram: string | null
          logo_path: string | null
          max_advance_days: number | null
          max_open_per_phone: number | null
          min_advance_minutes: number | null
          name: string
          positioning: string | null
          privacy_contact: string | null
          slogan: string | null
          slot_interval_minutes: number | null
          state: string | null
          timezone: string
          updated_at: string
          whatsapp: string | null
        }
        Insert: {
          about_text?: string | null
          about_title?: string | null
          address_line?: string | null
          booking_enabled?: boolean
          buffer_minutes?: number
          cancellation_policy?: string | null
          demo_mode?: boolean
          city?: string | null
          country?: string | null
          description?: string | null
          email?: string | null
          hero_image_path?: string | null
          hero_subtitle?: string | null
          hero_title?: string | null
          id?: number
          instagram?: string | null
          logo_path?: string | null
          max_advance_days?: number | null
          max_open_per_phone?: number | null
          min_advance_minutes?: number | null
          name: string
          positioning?: string | null
          privacy_contact?: string | null
          slogan?: string | null
          slot_interval_minutes?: number | null
          state?: string | null
          timezone?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          about_text?: string | null
          about_title?: string | null
          address_line?: string | null
          booking_enabled?: boolean
          buffer_minutes?: number
          cancellation_policy?: string | null
          demo_mode?: boolean
          city?: string | null
          country?: string | null
          description?: string | null
          email?: string | null
          hero_image_path?: string | null
          hero_subtitle?: string | null
          hero_title?: string | null
          id?: number
          instagram?: string | null
          logo_path?: string | null
          max_advance_days?: number | null
          max_open_per_phone?: number | null
          min_advance_minutes?: number | null
          name?: string
          positioning?: string | null
          privacy_contact?: string | null
          slogan?: string | null
          slot_interval_minutes?: number | null
          state?: string | null
          timezone?: string
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      blocked_times: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          professional_id: string | null
          reason: string | null
          starts_at: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          professional_id?: string | null
          reason?: string | null
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          professional_id?: string | null
          reason?: string | null
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocked_times_professional_id_fkey"
            columns: ["professional_id"]
            isOneToOne: false
            referencedRelation: "professionals"
            referencedColumns: ["id"]
          },
        ]
      }
      business_hour_breaks: {
        Row: {
          ends_at: string
          id: string
          label: string | null
          starts_at: string
          weekday: number
        }
        Insert: {
          ends_at: string
          id?: string
          label?: string | null
          starts_at: string
          weekday: number
        }
        Update: {
          ends_at?: string
          id?: string
          label?: string | null
          starts_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "business_hour_breaks_weekday_fkey"
            columns: ["weekday"]
            isOneToOne: false
            referencedRelation: "business_hours"
            referencedColumns: ["weekday"]
          },
        ]
      }
      business_hours: {
        Row: {
          closes_at: string | null
          is_open: boolean
          opens_at: string | null
          weekday: number
        }
        Insert: {
          closes_at?: string | null
          is_open?: boolean
          opens_at?: string | null
          weekday: number
        }
        Update: {
          closes_at?: string | null
          is_open?: boolean
          opens_at?: string | null
          weekday?: number
        }
        Relationships: []
      }
      cash_closings: {
        Row: {
          balance_cents: number
          by_method: Json
          closed_at: string
          closed_by: string | null
          date: string
          expenses_paid_cents: number
          id: string
          notes: string | null
          received_cents: number
        }
        Insert: {
          balance_cents: number
          by_method?: Json
          closed_at?: string
          closed_by?: string | null
          date: string
          expenses_paid_cents: number
          id?: string
          notes?: string | null
          received_cents: number
        }
        Update: {
          balance_cents?: number
          by_method?: Json
          closed_at?: string
          closed_by?: string | null
          date?: string
          expenses_paid_cents?: number
          id?: string
          notes?: string | null
          received_cents?: number
        }
        Relationships: []
      }
      customers: {
        Row: {
          anonymized_at: string | null
          consent_at: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          notes: string | null
          phone: string
          updated_at: string
        }
        Insert: {
          anonymized_at?: string | null
          consent_at?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          notes?: string | null
          phone: string
          updated_at?: string
        }
        Update: {
          anonymized_at?: string | null
          consent_at?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      financial_categories: {
        Row: {
          active: boolean
          id: string
          name: string
          sort_order: number
          system_key: string | null
          type: Database["public"]["Enums"]["transaction_type"]
        }
        Insert: {
          active?: boolean
          id?: string
          name: string
          sort_order?: number
          type: Database["public"]["Enums"]["transaction_type"]
        }
        Update: {
          active?: boolean
          id?: string
          name?: string
          sort_order?: number
          type?: Database["public"]["Enums"]["transaction_type"]
        }
        Relationships: []
      }
      financial_transactions: {
        Row: {
          amount_cents: number
          category_id: string
          created_at: string
          deleted_at: string | null
          description: string
          due_date: string
          id: string
          notes: string | null
          paid_at: string | null
          payment_method_id: string | null
          source: Database["public"]["Enums"]["transaction_source"]
          source_id: string | null
          status: Database["public"]["Enums"]["transaction_status"]
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string
        }
        Insert: {
          amount_cents: number
          category_id: string
          created_at?: string
          deleted_at?: string | null
          description: string
          due_date: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method_id?: string | null
          source?: Database["public"]["Enums"]["transaction_source"]
          source_id?: string | null
          status?: Database["public"]["Enums"]["transaction_status"]
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          category_id?: string
          created_at?: string
          deleted_at?: string | null
          description?: string
          due_date?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          payment_method_id?: string | null
          source?: Database["public"]["Enums"]["transaction_source"]
          source_id?: string | null
          status?: Database["public"]["Enums"]["transaction_status"]
          type?: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "financial_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      gallery_images: {
        Row: {
          active: boolean
          caption: string | null
          created_at: string
          id: string
          image_path: string
          sort_order: number
        }
        Insert: {
          active?: boolean
          caption?: string | null
          created_at?: string
          id?: string
          image_path: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          caption?: string | null
          created_at?: string
          id?: string
          image_path?: string
          sort_order?: number
        }
        Relationships: []
      }
      inventory_movements: {
        Row: {
          created_at: string
          customer_id: string | null
          id: string
          product_id: string
          quantity: number
          reason: string | null
          type: Database["public"]["Enums"]["movement_type"]
          unit_cost_cents: number | null
          unit_price_cents: number | null
        }
        Insert: {
          created_at?: string
          customer_id?: string | null
          id?: string
          product_id: string
          quantity: number
          reason?: string | null
          type: Database["public"]["Enums"]["movement_type"]
          unit_cost_cents?: number | null
          unit_price_cents?: number | null
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          id?: string
          product_id?: string
          quantity?: number
          reason?: string | null
          type?: Database["public"]["Enums"]["movement_type"]
          unit_cost_cents?: number | null
          unit_price_cents?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_profile: {
        Row: {
          biography: string | null
          career_start: string | null
          career_start_precision: string | null
          how_started: string | null
          id: number
          is_published: boolean
          name: string | null
          photo_alt: string | null
          photo_path: string | null
          professional_title: string | null
          published: Json | null
          published_at: string | null
          quote: string | null
          specialties: string[]
          trajectory: string | null
          updated_at: string
        }
        // Linha única (id = 1), criada pela migration. O painel só faz UPDATE.
        Insert: {
          biography?: string | null
          career_start?: string | null
          career_start_precision?: string | null
          how_started?: string | null
          id?: number
          is_published?: boolean
          name?: string | null
          photo_alt?: string | null
          photo_path?: string | null
          professional_title?: string | null
          published?: Json | null
          published_at?: string | null
          quote?: string | null
          specialties?: string[]
          trajectory?: string | null
          updated_at?: string
        }
        Update: {
          biography?: string | null
          career_start?: string | null
          career_start_precision?: string | null
          how_started?: string | null
          id?: number
          is_published?: boolean
          name?: string | null
          photo_alt?: string | null
          photo_path?: string | null
          professional_title?: string | null
          published?: Json | null
          published_at?: string | null
          quote?: string | null
          specialties?: string[]
          trajectory?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          active: boolean
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          active?: boolean
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      product_categories: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean
          category_id: string | null
          cost_cents: number
          created_at: string
          for_sale: boolean
          id: string
          min_quantity: number
          name: string
          price_cents: number | null
          quantity: number
          sku: string | null
          supplier_id: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          category_id?: string | null
          cost_cents?: number
          created_at?: string
          for_sale?: boolean
          id?: string
          min_quantity?: number
          name: string
          price_cents?: number | null
          sku?: string | null
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          category_id?: string | null
          cost_cents?: number
          created_at?: string
          for_sale?: boolean
          id?: string
          min_quantity?: number
          name?: string
          price_cents?: number | null
          sku?: string | null
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      professionals: {
        Row: {
          active: boolean
          bio: string | null
          created_at: string
          id: string
          name: string
          photo_path: string | null
          sort_order: number
        }
        Insert: {
          active?: boolean
          bio?: string | null
          created_at?: string
          id?: string
          name: string
          photo_path?: string | null
          sort_order?: number
        }
        Update: {
          active?: boolean
          bio?: string | null
          created_at?: string
          id?: string
          name?: string
          photo_path?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          full_name: string | null
          id: string
          password_set: boolean
          role: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          full_name?: string | null
          id: string
          password_set?: boolean
          role?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          full_name?: string | null
          id?: string
          password_set?: boolean
          role?: string
        }
        Relationships: []
      }
      schedule_exceptions: {
        Row: {
          closes_at: string | null
          created_at: string
          date: string
          id: string
          kind: Database["public"]["Enums"]["exception_kind"]
          label: string | null
          opens_at: string | null
        }
        Insert: {
          closes_at?: string | null
          created_at?: string
          date: string
          id?: string
          kind: Database["public"]["Enums"]["exception_kind"]
          label?: string | null
          opens_at?: string | null
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          date?: string
          id?: string
          kind?: Database["public"]["Enums"]["exception_kind"]
          label?: string | null
          opens_at?: string | null
        }
        Relationships: []
      }
      service_categories: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      services: {
        Row: {
          active: boolean
          category_id: string | null
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          image_path: string | null
          name: string
          price_cents: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          category_id?: string | null
          created_at?: string
          description?: string | null
          duration_minutes: number
          id?: string
          image_path?: string | null
          name: string
          price_cents: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          category_id?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          image_path?: string | null
          name?: string
          price_cents?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      site_highlights: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          sort_order: number
          title: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          sort_order?: number
          title: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      testimonials: {
        Row: {
          author_name: string
          authorized: boolean
          content: string
          created_at: string
          id: string
          published: boolean
          sort_order: number
        }
        Insert: {
          author_name: string
          authorized?: boolean
          content: string
          created_at?: string
          id?: string
          published?: boolean
          sort_order?: number
        }
        Update: {
          author_name?: string
          authorized?: boolean
          content?: string
          created_at?: string
          id?: string
          published?: boolean
          sort_order?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adjust_stock: {
        Args: { p_new_quantity: number; p_product_id: string; p_reason: string }
        Returns: undefined
      }
      admin_available_slots: {
        Args: { p_date: string; p_service_id: string }
        Returns: { starts_at: string }[]
      }
      anonymize_customer: { Args: { p_customer_id: string }; Returns: undefined }
      booking_readiness: { Args: Record<PropertyKey, never>; Returns: Json }
      cancel_product_sale: {
        Args: { p_movement_id: string; p_reason?: string }
        Returns: undefined
      }
      clear_demo_content: { Args: Record<PropertyKey, never>; Returns: Json }
      close_cash_day: {
        Args: { p_date: string; p_notes?: string }
        Returns: Database["public"]["Tables"]["cash_closings"]["Row"]
      }
      create_public_booking: {
        Args: {
          p_consent: boolean
          p_name: string
          p_phone: string
          p_service_id: string
          p_starts_at: string
        }
        Returns: Json
      }
      customer_stats: { Args: { p_customer_id: string }; Returns: Json }
      get_available_days: {
        Args: { p_service_id: string }
        Returns: { day: string }[]
      }
      get_available_slots: {
        Args: { p_date: string; p_service_id: string }
        Returns: { starts_at: string }[]
      }
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      merge_customers: { Args: { p_keep: string; p_remove: string }; Returns: undefined }
      mark_password_set: { Args: Record<PropertyKey, never>; Returns: undefined }
      publish_owner_profile: { Args: Record<PropertyKey, never>; Returns: Json }
      public_owner_profile: { Args: Record<PropertyKey, never>; Returns: Json }
      owner_email_matches: { Args: { p_email: string }; Returns: boolean }
      owner_setup_state: { Args: Record<PropertyKey, never>; Returns: Json }
      register_product_sale: {
        Args: {
          p_customer_id?: string
          p_paid?: boolean
          p_payment_method_id: string
          p_product_id: string
          p_quantity: number
          p_unit_price_cents: number
        }
        Returns: Json
      }
      report_monthly: {
        Args: { p_months?: number }
        Returns: {
          completed: number
          expenses_cents: number
          month: string
          received_cents: number
        }[]
      }
      report_summary: { Args: { p_from: string; p_to: string }; Returns: Json }
      set_booking_enabled: { Args: { p_enabled: boolean }; Returns: Json }
      unpublish_owner_profile: { Args: Record<PropertyKey, never>; Returns: undefined }
    }
    Enums: {
      appointment_source: "online" | "manual"
      appointment_status: "pendente" | "confirmado" | "concluido" | "cancelado" | "nao_compareceu"
      exception_kind: "fechado" | "horario_especial"
      movement_type: "entrada" | "saida" | "venda" | "ajuste"
      transaction_source: "manual" | "atendimento" | "venda_produto"
      transaction_status: "pendente" | "pago"
      transaction_type: "receita" | "despesa"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]
