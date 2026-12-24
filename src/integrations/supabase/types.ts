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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      acessos: {
        Row: {
          ativo: boolean
          criado_em: string
          email: string
          id: string
          instrutor_id: string | null
          lead_id: string | null
          marca_id: string | null
          perfil: Database["public"]["Enums"]["perfil"]
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          email: string
          id?: string
          instrutor_id?: string | null
          lead_id?: string | null
          marca_id?: string | null
          perfil: Database["public"]["Enums"]["perfil"]
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          email?: string
          id?: string
          instrutor_id?: string | null
          lead_id?: string | null
          marca_id?: string | null
          perfil?: Database["public"]["Enums"]["perfil"]
        }
        Relationships: [
          {
            foreignKeyName: "acessos_instrutor_id_fkey"
            columns: ["instrutor_id"]
            isOneToOne: false
            referencedRelation: "instrutores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acessos_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acessos_marca_id_fkey"
            columns: ["marca_id"]
            isOneToOne: false
            referencedRelation: "marcas"
            referencedColumns: ["id"]
          },
        ]
      }
      auditoria: {
        Row: {
          acao: string
          antes: Json | null
          autor: string | null
          criado_em: string
          depois: Json | null
          id: number
          registro: string | null
          tabela: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          antes?: Json | null
          autor?: string | null
          criado_em?: string
          depois?: Json | null
          id?: never
          registro?: string | null
          tabela: string
        }
        Update: {
          acao?: string
          antes?: Json | null
          autor?: string | null
          criado_em?: string
          depois?: Json | null
          id?: never
          registro?: string | null
          tabela?: string
        }
        Relationships: []
      }
      aulas: {
        Row: {
          concluida_em: string | null
          criado_em: string
          excecao_por: string | null
          fim: string
          id: string
          inicio: string
          instrutor_id: string
          lead_id: string
          local: string
          motivo: string | null
          pacote_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          concluida_em?: string | null
          criado_em?: string
          excecao_por?: string | null
          fim: string
          id?: string
          inicio: string
          instrutor_id: string
          lead_id: string
          local: string
          motivo?: string | null
          pacote_id: string
          status?: string
        }
        Update: {
          concluida_em?: string | null
          criado_em?: string
          excecao_por?: string | null
          fim?: string
          id?: string
          inicio?: string
          instrutor_id?: string
          lead_id?: string
          local?: string
          motivo?: string | null
          pacote_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "aulas_instrutor_id_fkey"
            columns: ["instrutor_id"]
            isOneToOne: false
            referencedRelation: "instrutores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aulas_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aulas_pacote_id_fkey"
            columns: ["pacote_id"]
            isOneToOne: false
            referencedRelation: "pacotes"
            referencedColumns: ["id"]
          },
        ]
      }
      bloqueios: {
        Row: {
          anotacao: string | null
          fim: string
          id: string
          inicio: string
          instrutor_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          anotacao?: string | null
          fim: string
          id?: string
          inicio: string
          instrutor_id: string
          tipo?: string
        }
        Update: {
          anotacao?: string | null
          fim?: string
          id?: string
          inicio?: string
          instrutor_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "bloqueios_instrutor_id_fkey"
            columns: ["instrutor_id"]
            isOneToOne: false
            referencedRelation: "instrutores"
            referencedColumns: ["id"]
          },
        ]
      }
      disponibilidade: {
        Row: {
          dia_semana: number
          fim: string
          id: string
          inicio: string
          instrutor_id: string
        }
        ComputedFields: never
        Insert: {
          dia_semana: number
          fim: string
          id?: string
          inicio: string
          instrutor_id: string
        }
        Update: {
          dia_semana?: number
          fim?: string
          id?: string
          inicio?: string
          instrutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "disponibilidade_instrutor_id_fkey"
            columns: ["instrutor_id"]
            isOneToOne: false
            referencedRelation: "instrutores"
            referencedColumns: ["id"]
          },
        ]
      }
      instrutor_contato: {
        Row: {
          cpf_cnpj: string | null
          email: string | null
          endereco: string | null
          instrutor_id: string
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          cpf_cnpj?: string | null
          email?: string | null
          endereco?: string | null
          instrutor_id: string
          telefone?: string | null
        }
        Update: {
          cpf_cnpj?: string | null
          email?: string | null
          endereco?: string | null
          instrutor_id?: string
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "instrutor_contato_instrutor_id_fkey"
            columns: ["instrutor_id"]
            isOneToOne: true
            referencedRelation: "instrutores"
            referencedColumns: ["id"]
          },
        ]
      }
      instrutor_documentos: {
        Row: {
          arquivo: string | null
          conferido: boolean
          conferido_em: string | null
          conferido_por: string | null
          id: string
          instrutor_id: string
          tipo: string
          validade: string | null
        }
        ComputedFields: never
        Insert: {
          arquivo?: string | null
          conferido?: boolean
          conferido_em?: string | null
          conferido_por?: string | null
          id?: string
          instrutor_id: string
          tipo: string
          validade?: string | null
        }
        Update: {
          arquivo?: string | null
          conferido?: boolean
          conferido_em?: string | null
          conferido_por?: string | null
          id?: string
          instrutor_id?: string
          tipo?: string
          validade?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "instrutor_documentos_instrutor_id_fkey"
            columns: ["instrutor_id"]
            isOneToOne: false
            referencedRelation: "instrutores"
            referencedColumns: ["id"]
          },
        ]
      }
      instrutor_pagamento: {
        Row: {
          chave_pix: string
          instrutor_id: string
        }
        ComputedFields: never
        Insert: {
          chave_pix: string
          instrutor_id: string
        }
        Update: {
          chave_pix?: string
          instrutor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "instrutor_pagamento_instrutor_id_fkey"
            columns: ["instrutor_id"]
            isOneToOne: true
            referencedRelation: "instrutores"
            referencedColumns: ["id"]
          },
        ]
      }
      instrutores: {
        Row: {
          antecedencia_horas: number
          bairros: string[]
          categorias: string[]
          cidade: string
          criado_em: string
          entrevista_ok: boolean
          etapa: string
          foto_url: string | null
          id: string
          marca_id: string
          nome: string
          nota: number | null
        }
        ComputedFields: never
        Insert: {
          antecedencia_horas?: number
          bairros?: string[]
          categorias?: string[]
          cidade: string
          criado_em?: string
          entrevista_ok?: boolean
          etapa?: string
          foto_url?: string | null
          id?: string
          marca_id?: string
          nome: string
          nota?: number | null
        }
        Update: {
          antecedencia_horas?: number
          bairros?: string[]
          categorias?: string[]
          cidade?: string
          criado_em?: string
          entrevista_ok?: boolean
          etapa?: string
          foto_url?: string | null
          id?: string
          marca_id?: string
          nome?: string
          nota?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "instrutores_marca_id_fkey"
            columns: ["marca_id"]
            isOneToOne: false
            referencedRelation: "marcas"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_historico: {
        Row: {
          autor: string | null
          criado_em: string
          id: string
          lead_id: string
          texto: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          autor?: string | null
          criado_em?: string
          id?: string
          lead_id: string
          texto: string
          tipo?: string
        }
        Update: {
          autor?: string | null
          criado_em?: string
          id?: string
          lead_id?: string
          texto?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_historico_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          bairro: string | null
          cambio: string | null
          categoria: string | null
          cidade: string | null
          criado_em: string
          email: string | null
          etapa: string
          horarios: string | null
          id: string
          licenca_aprendizagem: boolean
          marca_id: string
          modelos: string | null
          motivo_perda: string | null
          nome: string
          observacao: string | null
          origem: string | null
          proximo_contato: string | null
          responsavel: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          cambio?: string | null
          categoria?: string | null
          cidade?: string | null
          criado_em?: string
          email?: string | null
          etapa?: string
          horarios?: string | null
          id?: string
          licenca_aprendizagem?: boolean
          marca_id: string
          modelos?: string | null
          motivo_perda?: string | null
          nome: string
          observacao?: string | null
          origem?: string | null
          proximo_contato?: string | null
          responsavel?: string | null
          whatsapp?: string | null
        }
        Update: {
          bairro?: string | null
          cambio?: string | null
          categoria?: string | null
          cidade?: string | null
          criado_em?: string
          email?: string | null
          etapa?: string
          horarios?: string | null
          id?: string
          licenca_aprendizagem?: boolean
          marca_id?: string
          modelos?: string | null
          motivo_perda?: string | null
          nome?: string
          observacao?: string | null
          origem?: string | null
          proximo_contato?: string | null
          responsavel?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_marca_id_fkey"
            columns: ["marca_id"]
            isOneToOne: false
            referencedRelation: "marcas"
            referencedColumns: ["id"]
          },
        ]
      }
      marcas: {
        Row: {
          ativa: boolean
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          id: string
          nome: string
        }
        Update: {
          ativa?: boolean
          id?: string
          nome?: string
        }
        Relationships: []
      }
      pacote_repasse: {
        Row: {
          pacote_id: string
          percentual_instrutor: number
          valor_aula_instrutor: number
        }
        ComputedFields: never
        Insert: {
          pacote_id: string
          percentual_instrutor: number
          valor_aula_instrutor: number
        }
        Update: {
          pacote_id?: string
          percentual_instrutor?: number
          valor_aula_instrutor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pacote_repasse_pacote_id_fkey"
            columns: ["pacote_id"]
            isOneToOne: true
            referencedRelation: "pacotes"
            referencedColumns: ["id"]
          },
        ]
      }
      pacotes: {
        Row: {
          aulas: number
          cobranca_id: string | null
          criado_em: string
          forma: string
          id: string
          instrutor_id: string
          lead_id: string
          marca_id: string
          pago_em: string | null
          preco_total: number
          status: string
          tabela_id: string
          valido_ate: string | null
          vendido_por: string | null
        }
        ComputedFields: never
        Insert: {
          aulas: number
          cobranca_id?: string | null
          criado_em?: string
          forma: string
          id?: string
          instrutor_id: string
          lead_id: string
          marca_id?: string
          pago_em?: string | null
          preco_total: number
          status?: string
          tabela_id: string
          valido_ate?: string | null
          vendido_por?: string | null
        }
        Update: {
          aulas?: number
          cobranca_id?: string | null
          criado_em?: string
          forma?: string
          id?: string
          instrutor_id?: string
          lead_id?: string
          marca_id?: string
          pago_em?: string | null
          preco_total?: number
          status?: string
          tabela_id?: string
          valido_ate?: string | null
          vendido_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pacotes_instrutor_id_fkey"
            columns: ["instrutor_id"]
            isOneToOne: false
            referencedRelation: "instrutores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pacotes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pacotes_marca_id_fkey"
            columns: ["marca_id"]
            isOneToOne: false
            referencedRelation: "marcas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pacotes_tabela_id_fkey"
            columns: ["tabela_id"]
            isOneToOne: false
            referencedRelation: "tabela_pacotes"
            referencedColumns: ["id"]
          },
        ]
      }
      procura_sem_instrutor: {
        Row: {
          cambio: string | null
          categoria: string | null
          cidade: string
          criado_em: string
          id: string
          lead_id: string | null
          marca_id: string
        }
        ComputedFields: never
        Insert: {
          cambio?: string | null
          categoria?: string | null
          cidade: string
          criado_em?: string
          id?: string
          lead_id?: string | null
          marca_id?: string
        }
        Update: {
          cambio?: string | null
          categoria?: string | null
          cidade?: string
          criado_em?: string
          id?: string
          lead_id?: string | null
          marca_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "procura_sem_instrutor_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "procura_sem_instrutor_marca_id_fkey"
            columns: ["marca_id"]
            isOneToOne: false
            referencedRelation: "marcas"
            referencedColumns: ["id"]
          },
        ]
      }
      regras_repasse: {
        Row: {
          id: string
          marca_id: string
          percentual_instrutor: number
          vigente_desde: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          marca_id?: string
          percentual_instrutor: number
          vigente_desde?: string
        }
        Update: {
          id?: string
          marca_id?: string
          percentual_instrutor?: number
          vigente_desde?: string
        }
        Relationships: [
          {
            foreignKeyName: "regras_repasse_marca_id_fkey"
            columns: ["marca_id"]
            isOneToOne: false
            referencedRelation: "marcas"
            referencedColumns: ["id"]
          },
        ]
      }
      repasse_itens: {
        Row: {
          aula_id: string
          repasse_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          aula_id: string
          repasse_id: string
          valor: number
        }
        Update: {
          aula_id?: string
          repasse_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "repasse_itens_aula_id_fkey"
            columns: ["aula_id"]
            isOneToOne: true
            referencedRelation: "aulas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repasse_itens_repasse_id_fkey"
            columns: ["repasse_id"]
            isOneToOne: false
            referencedRelation: "repasses"
            referencedColumns: ["id"]
          },
        ]
      }
      repasses: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          comprovante: string | null
          id: string
          instrutor_id: string
          marca_id: string
          pago_em: string | null
          segunda: string
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          comprovante?: string | null
          id?: string
          instrutor_id: string
          marca_id?: string
          pago_em?: string | null
          segunda: string
          status?: string
          valor?: number
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          comprovante?: string | null
          id?: string
          instrutor_id?: string
          marca_id?: string
          pago_em?: string | null
          segunda?: string
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "repasses_instrutor_id_fkey"
            columns: ["instrutor_id"]
            isOneToOne: false
            referencedRelation: "instrutores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repasses_marca_id_fkey"
            columns: ["marca_id"]
            isOneToOne: false
            referencedRelation: "marcas"
            referencedColumns: ["id"]
          },
        ]
      }
      tabela_pacotes: {
        Row: {
          ativo: boolean
          aulas: number
          id: string
          marca_id: string
          nome: string
          preco: number
          validade_meses: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          aulas: number
          id?: string
          marca_id?: string
          nome: string
          preco: number
          validade_meses?: number
        }
        Update: {
          ativo?: boolean
          aulas?: number
          id?: string
          marca_id?: string
          nome?: string
          preco?: number
          validade_meses?: number
        }
        Relationships: [
          {
            foreignKeyName: "tabela_pacotes_marca_id_fkey"
            columns: ["marca_id"]
            isOneToOne: false
            referencedRelation: "marcas"
            referencedColumns: ["id"]
          },
        ]
      }
      validacoes: {
        Row: {
          aconteceu: boolean
          aula_id: string
          autor: string
          criado_em: string
          id: string
          lado: string
          observacao: string | null
        }
        ComputedFields: never
        Insert: {
          aconteceu: boolean
          aula_id: string
          autor: string
          criado_em?: string
          id?: string
          lado: string
          observacao?: string | null
        }
        Update: {
          aconteceu?: boolean
          aula_id?: string
          autor?: string
          criado_em?: string
          id?: string
          lado?: string
          observacao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "validacoes_aula_id_fkey"
            columns: ["aula_id"]
            isOneToOne: false
            referencedRelation: "aulas"
            referencedColumns: ["id"]
          },
        ]
      }
      veiculos: {
        Row: {
          ano: number
          cambio: string | null
          crlv_ok: boolean
          crlv_validade: string | null
          duplo_comando: boolean
          estado_ok: boolean
          faixa_ok: boolean
          id: string
          instrutor_id: string
          modelo: string
          placa: string | null
          proprietario: string | null
          seguro_ok: boolean
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ano: number
          cambio?: string | null
          crlv_ok?: boolean
          crlv_validade?: string | null
          duplo_comando?: boolean
          estado_ok?: boolean
          faixa_ok?: boolean
          id?: string
          instrutor_id: string
          modelo: string
          placa?: string | null
          proprietario?: string | null
          seguro_ok?: boolean
          tipo: string
        }
        Update: {
          ano?: number
          cambio?: string | null
          crlv_ok?: boolean
          crlv_validade?: string | null
          duplo_comando?: boolean
          estado_ok?: boolean
          faixa_ok?: boolean
          id?: string
          instrutor_id?: string
          modelo?: string
          placa?: string | null
          proprietario?: string | null
          seguro_ok?: boolean
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "veiculos_instrutor_id_fkey"
            columns: ["instrutor_id"]
            isOneToOne: false
            referencedRelation: "instrutores"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      agenda_ocupada: {
        Args: { p_ate: string; p_de: string; p_instrutor: string }
        Returns: {
          fim: string
          inicio: string
        }[]
      }
      avancar_repasse: {
        Args: { p_comprovante?: string; p_repasse: string }
        Returns: string
      }
      buscar_instrutores: {
        Args: {
          p_bairro?: string
          p_cambio?: string
          p_categoria: string
          p_cidade: string
        }
        Returns: {
          bairros: string[]
          categorias: string[]
          cidade: string
          foto_url: string
          id: string
          no_bairro: boolean
          nome: string
          nota: number
          veiculos: Json
        }[]
      }
      cancelar_aula: {
        Args: { p_aula: string; p_excecao?: boolean; p_motivo: string }
        Returns: string
      }
      confirmar_pagamento: {
        Args: { p_cobranca?: string; p_pacote: string }
        Returns: undefined
      }
      fechar_semana: { Args: { p_segunda: string }; Returns: number }
      marca_do_instrutor: { Args: { p: string }; Returns: string }
      meu_email: { Args: Record<PropertyKey, never>; Returns: string }
      meu_instrutor: { Args: Record<PropertyKey, never>; Returns: string }
      meu_lead: { Args: Record<PropertyKey, never>; Returns: string }
      minhas_aulas: {
        Args: Record<PropertyKey, never>
        Returns: {
          categoria: string
          com_quem: string
          fim: string
          id: string
          inicio: string
          ja_respondi: boolean
          local: string
          status: string
        }[]
      }
      pendencias_instrutor: { Args: { p: string }; Returns: string[] }
      pode: {
        Args: {
          p_marca: string
          p_perfis: Database["public"]["Enums"]["perfil"][]
        }
        Returns: boolean
      }
      propor_aula: {
        Args: {
          p_fim: string
          p_inicio: string
          p_local: string
          p_pacote: string
        }
        Returns: string
      }
      registrar_ocorrencia: {
        Args: { p_aula: string; p_motivo: string; p_status: string }
        Returns: undefined
      }
      responder_aula: {
        Args: { p_aceita: boolean; p_aula: string; p_motivo?: string }
        Returns: undefined
      }
      saldo_pacote: { Args: { p: string }; Returns: number }
      sou_super: { Args: Record<PropertyKey, never>; Returns: boolean }
      validar_aula: {
        Args: { p_aconteceu: boolean; p_aula: string; p_obs?: string }
        Returns: string
      }
      vender_pacote: {
        Args: {
          p_forma: string
          p_instrutor: string
          p_lead: string
          p_tabela: string
        }
        Returns: string
      }
    }
    Enums: {
      perfil:
        | "super"
        | "admin"
        | "comercial"
        | "suporte"
        | "financeiro"
        | "instrutor"
        | "aluno"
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
      perfil: [
        "super",
        "admin",
        "comercial",
        "suporte",
        "financeiro",
        "instrutor",
        "aluno",
      ],
    },
  },
} as const
