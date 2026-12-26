export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      acessos: {
        Row: {
          ativo: boolean;
          cargo_id: string | null;
          contato_id: string | null;
          criado_em: string;
          departamentos: NonNullable<Json>;
          email: string;
          empresa_id: string | null;
          id: string;
          instrutor_id: string | null;
          perfil: Database["public"]["Enums"]["perfil"];
          setores: string[];
          vale_ate: string | null;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          cargo_id?: string | null;
          contato_id?: string | null;
          criado_em?: string;
          departamentos?: NonNullable<Json>;
          email: string;
          empresa_id?: string | null;
          id?: string;
          instrutor_id?: string | null;
          perfil: Database["public"]["Enums"]["perfil"];
          setores?: string[];
          vale_ate?: string | null;
        };
        Update: {
          ativo?: boolean;
          cargo_id?: string | null;
          contato_id?: string | null;
          criado_em?: string;
          departamentos?: NonNullable<Json>;
          email?: string;
          empresa_id?: string | null;
          id?: string;
          instrutor_id?: string | null;
          perfil?: Database["public"]["Enums"]["perfil"];
          setores?: string[];
          vale_ate?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "acessos_cargo_id_fkey";
            columns: ["cargo_id"];
            isOneToOne: false;
            referencedRelation: "cargos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "acessos_contato_id_fkey";
            columns: ["contato_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "acessos_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "acessos_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      acessos_suporte: {
        Row: {
          empresa_id: string;
          id: string;
          liberado_em: string | null;
          liberado_por: string | null;
          motivo: string;
          pedido_em: string;
          pedido_por: string;
          vale_ate: string | null;
        };
        ComputedFields: never;
        Insert: {
          empresa_id: string;
          id?: string;
          liberado_em?: string | null;
          liberado_por?: string | null;
          motivo: string;
          pedido_em?: string;
          pedido_por: string;
          vale_ate?: string | null;
        };
        Update: {
          empresa_id?: string;
          id?: string;
          liberado_em?: string | null;
          liberado_por?: string | null;
          motivo?: string;
          pedido_em?: string;
          pedido_por?: string;
          vale_ate?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "acessos_suporte_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      agendamentos: {
        Row: {
          agenda_id: string;
          contato_id: string;
          criado_em: string;
          criado_por: string | null;
          empresa_id: string;
          fim: string;
          id: string;
          inicio: string;
          negocio_id: string | null;
          observacao: string | null;
          profissional_id: string;
          servico_id: string | null;
          situacao: string;
        };
        ComputedFields: never;
        Insert: {
          agenda_id: string;
          contato_id: string;
          criado_em?: string;
          criado_por?: string | null;
          empresa_id: string;
          fim: string;
          id?: string;
          inicio: string;
          negocio_id?: string | null;
          observacao?: string | null;
          profissional_id: string;
          servico_id?: string | null;
          situacao?: string;
        };
        Update: {
          agenda_id?: string;
          contato_id?: string;
          criado_em?: string;
          criado_por?: string | null;
          empresa_id?: string;
          fim?: string;
          id?: string;
          inicio?: string;
          negocio_id?: string | null;
          observacao?: string | null;
          profissional_id?: string;
          servico_id?: string | null;
          situacao?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agendamentos_agenda_id_empresa_id_fkey";
            columns: ["agenda_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "agendas";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "agendamentos_contato_id_empresa_id_fkey";
            columns: ["contato_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "agendamentos_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "agendamentos_negocio_id_contato_id_fkey";
            columns: ["negocio_id", "contato_id"];
            isOneToOne: false;
            referencedRelation: "negocios";
            referencedColumns: ["id", "contato_id"];
          },
          {
            foreignKeyName: "agendamentos_profissional_id_empresa_id_fkey";
            columns: ["profissional_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "profissionais";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "agendamentos_servico_id_empresa_id_fkey";
            columns: ["servico_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "servicos";
            referencedColumns: ["id", "empresa_id"];
          },
        ];
      };
      agendas: {
        Row: {
          ativa: boolean;
          empresa_id: string;
          id: string;
          nome: string;
        };
        ComputedFields: never;
        Insert: {
          ativa?: boolean;
          empresa_id: string;
          id?: string;
          nome: string;
        };
        Update: {
          ativa?: boolean;
          empresa_id?: string;
          id?: string;
          nome?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agendas_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      alunos: {
        Row: {
          cambio: string | null;
          categoria: string | null;
          contato_id: string;
          empresa_id: string;
          horarios: string | null;
          licenca_aprendizagem: boolean;
          modelos: string | null;
        };
        ComputedFields: never;
        Insert: {
          cambio?: string | null;
          categoria?: string | null;
          contato_id: string;
          empresa_id?: string;
          horarios?: string | null;
          licenca_aprendizagem?: boolean;
          modelos?: string | null;
        };
        Update: {
          cambio?: string | null;
          categoria?: string | null;
          contato_id?: string;
          empresa_id?: string;
          horarios?: string | null;
          licenca_aprendizagem?: boolean;
          modelos?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "alunos_contato_id_empresa_id_fkey";
            columns: ["contato_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "alunos_contato_id_fkey";
            columns: ["contato_id"];
            isOneToOne: true;
            referencedRelation: "contatos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "alunos_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      auditoria: {
        Row: {
          acao: string;
          antes: Json | null;
          autor: string | null;
          criado_em: string;
          depois: Json | null;
          empresa_id: string | null;
          id: number;
          registro: string | null;
          tabela: string;
        };
        ComputedFields: never;
        Insert: {
          acao: string;
          antes?: Json | null;
          autor?: string | null;
          criado_em?: string;
          depois?: Json | null;
          empresa_id?: string | null;
          id?: never;
          registro?: string | null;
          tabela: string;
        };
        Update: {
          acao?: string;
          antes?: Json | null;
          autor?: string | null;
          criado_em?: string;
          depois?: Json | null;
          empresa_id?: string | null;
          id?: never;
          registro?: string | null;
          tabela?: string;
        };
        Relationships: [];
      };
      aulas: {
        Row: {
          concluida_em: string | null;
          contato_id: string;
          criado_em: string;
          excecao_por: string | null;
          fim: string;
          id: string;
          inicio: string;
          instrutor_id: string;
          local: string;
          motivo: string | null;
          pacote_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          concluida_em?: string | null;
          contato_id: string;
          criado_em?: string;
          excecao_por?: string | null;
          fim: string;
          id?: string;
          inicio: string;
          instrutor_id: string;
          local: string;
          motivo?: string | null;
          pacote_id: string;
          status?: string;
        };
        Update: {
          concluida_em?: string | null;
          contato_id?: string;
          criado_em?: string;
          excecao_por?: string | null;
          fim?: string;
          id?: string;
          inicio?: string;
          instrutor_id?: string;
          local?: string;
          motivo?: string | null;
          pacote_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "aulas_contato_id_fkey";
            columns: ["contato_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "aulas_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "aulas_pacote_id_fkey";
            columns: ["pacote_id"];
            isOneToOne: false;
            referencedRelation: "pacotes";
            referencedColumns: ["id"];
          },
        ];
      };
      bloqueios: {
        Row: {
          anotacao: string | null;
          fim: string;
          id: string;
          inicio: string;
          instrutor_id: string;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          anotacao?: string | null;
          fim: string;
          id?: string;
          inicio: string;
          instrutor_id: string;
          tipo?: string;
        };
        Update: {
          anotacao?: string | null;
          fim?: string;
          id?: string;
          inicio?: string;
          instrutor_id?: string;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bloqueios_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      campos: {
        Row: {
          alvo: string;
          chave: string;
          empresa_id: string;
          id: string;
          nome: string;
          opcoes: string[] | null;
          ordem: number;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          alvo: string;
          chave: string;
          empresa_id: string;
          id?: string;
          nome: string;
          opcoes?: string[] | null;
          ordem?: number;
          tipo?: string;
        };
        Update: {
          alvo?: string;
          chave?: string;
          empresa_id?: string;
          id?: string;
          nome?: string;
          opcoes?: string[] | null;
          ordem?: number;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "campos_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      canais: {
        Row: {
          criado_em: string;
          empresa_id: string;
          id: string;
          nome: string;
          numero: string | null;
          situacao: string;
          tipo: string;
          usa_ligacoes: boolean;
          usa_mensagens: boolean;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          empresa_id: string;
          id?: string;
          nome: string;
          numero?: string | null;
          situacao?: string;
          tipo: string;
          usa_ligacoes?: boolean;
          usa_mensagens?: boolean;
        };
        Update: {
          criado_em?: string;
          empresa_id?: string;
          id?: string;
          nome?: string;
          numero?: string | null;
          situacao?: string;
          tipo?: string;
          usa_ligacoes?: boolean;
          usa_mensagens?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "canais_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      cargos: {
        Row: {
          area: string;
          ativo: boolean;
          criado_em: string;
          departamentos: NonNullable<Json>;
          id: string;
          nivel: string;
          nome: string;
        };
        ComputedFields: never;
        Insert: {
          area: string;
          ativo?: boolean;
          criado_em?: string;
          departamentos: NonNullable<Json>;
          id?: string;
          nivel: string;
          nome: string;
        };
        Update: {
          area?: string;
          ativo?: boolean;
          criado_em?: string;
          departamentos?: NonNullable<Json>;
          id?: string;
          nivel?: string;
          nome?: string;
        };
        Relationships: [];
      };
      contas_servidor: {
        Row: {
          ativa: boolean;
          criado_em: string;
          uso: string;
          usuario_id: string;
        };
        ComputedFields: never;
        Insert: {
          ativa?: boolean;
          criado_em?: string;
          uso: string;
          usuario_id: string;
        };
        Update: {
          ativa?: boolean;
          criado_em?: string;
          uso?: string;
          usuario_id?: string;
        };
        Relationships: [];
      };
      contato_etiquetas: {
        Row: {
          contato_id: string;
          empresa_id: string;
          etiqueta_id: string;
        };
        ComputedFields: never;
        Insert: {
          contato_id: string;
          empresa_id: string;
          etiqueta_id: string;
        };
        Update: {
          contato_id?: string;
          empresa_id?: string;
          etiqueta_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contato_etiquetas_contato_id_empresa_id_fkey";
            columns: ["contato_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "contato_etiquetas_etiqueta_id_empresa_id_fkey";
            columns: ["etiqueta_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "etiquetas";
            referencedColumns: ["id", "empresa_id"];
          },
        ];
      };
      contatos: {
        Row: {
          bairro: string | null;
          campos: NonNullable<Json>;
          cidade: string | null;
          criado_em: string;
          email: string | null;
          empresa_id: string;
          id: string;
          nome: string;
          observacao: string | null;
          origem: string | null;
          responsavel: string | null;
          telefone: string | null;
          telefone_chave: string | null;
        };
        ComputedFields: never;
        Insert: {
          bairro?: string | null;
          campos?: NonNullable<Json>;
          cidade?: string | null;
          criado_em?: string;
          email?: string | null;
          empresa_id: string;
          id?: string;
          nome: string;
          observacao?: string | null;
          origem?: string | null;
          responsavel?: string | null;
          telefone?: string | null;
          telefone_chave?: string | null;
        };
        Update: {
          bairro?: string | null;
          campos?: NonNullable<Json>;
          cidade?: string | null;
          criado_em?: string;
          email?: string | null;
          empresa_id?: string;
          id?: string;
          nome?: string;
          observacao?: string | null;
          origem?: string | null;
          responsavel?: string | null;
          telefone?: string | null;
          telefone_chave?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "contatos_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      conversa_transferencias: {
        Row: {
          autor: string | null;
          conversa_id: string;
          criado_em: string;
          de_atendente: string | null;
          de_setor: string | null;
          id: string;
          motivo: string;
          para_atendente: string | null;
          para_setor: string | null;
        };
        ComputedFields: never;
        Insert: {
          autor?: string | null;
          conversa_id: string;
          criado_em?: string;
          de_atendente?: string | null;
          de_setor?: string | null;
          id?: string;
          motivo: string;
          para_atendente?: string | null;
          para_setor?: string | null;
        };
        Update: {
          autor?: string | null;
          conversa_id?: string;
          criado_em?: string;
          de_atendente?: string | null;
          de_setor?: string | null;
          id?: string;
          motivo?: string;
          para_atendente?: string | null;
          para_setor?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "conversa_transferencias_conversa_id_fkey";
            columns: ["conversa_id"];
            isOneToOne: false;
            referencedRelation: "conversas";
            referencedColumns: ["id"];
          },
        ];
      };
      conversas: {
        Row: {
          atendente: string | null;
          canal_id: string;
          contato_id: string;
          criado_em: string;
          empresa_id: string;
          encerrada_em: string | null;
          id: string;
          id_externo: string | null;
          nao_lidas: number;
          setor_id: string | null;
          situacao: string;
          ultima_mensagem_em: string | null;
        };
        ComputedFields: never;
        Insert: {
          atendente?: string | null;
          canal_id: string;
          contato_id: string;
          criado_em?: string;
          empresa_id: string;
          encerrada_em?: string | null;
          id?: string;
          id_externo?: string | null;
          nao_lidas?: number;
          setor_id?: string | null;
          situacao?: string;
          ultima_mensagem_em?: string | null;
        };
        Update: {
          atendente?: string | null;
          canal_id?: string;
          contato_id?: string;
          criado_em?: string;
          empresa_id?: string;
          encerrada_em?: string | null;
          id?: string;
          id_externo?: string | null;
          nao_lidas?: number;
          setor_id?: string | null;
          situacao?: string;
          ultima_mensagem_em?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "conversas_canal_id_empresa_id_fkey";
            columns: ["canal_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "canais";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "conversas_contato_id_empresa_id_fkey";
            columns: ["contato_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "conversas_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "conversas_setor_id_empresa_id_fkey";
            columns: ["setor_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "setores";
            referencedColumns: ["id", "empresa_id"];
          },
        ];
      };
      disponibilidade: {
        Row: {
          dia_semana: number;
          fim: string;
          id: string;
          inicio: string;
          instrutor_id: string;
        };
        ComputedFields: never;
        Insert: {
          dia_semana: number;
          fim: string;
          id?: string;
          inicio: string;
          instrutor_id: string;
        };
        Update: {
          dia_semana?: number;
          fim?: string;
          id?: string;
          inicio?: string;
          instrutor_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "disponibilidade_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      empresa_modulos: {
        Row: {
          alterado_em: string;
          alterado_por: string | null;
          ativo: boolean;
          empresa_id: string;
          modulo_id: string;
        };
        ComputedFields: never;
        Insert: {
          alterado_em?: string;
          alterado_por?: string | null;
          ativo?: boolean;
          empresa_id: string;
          modulo_id: string;
        };
        Update: {
          alterado_em?: string;
          alterado_por?: string | null;
          ativo?: boolean;
          empresa_id?: string;
          modulo_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "empresa_modulos_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "empresa_modulos_modulo_id_fkey";
            columns: ["modulo_id"];
            isOneToOne: false;
            referencedRelation: "modulos";
            referencedColumns: ["id"];
          },
        ];
      };
      empresas: {
        Row: {
          ativa: boolean;
          criado_em: string;
          id: string;
          marca_id: string;
          nome: string;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          ativa?: boolean;
          criado_em?: string;
          id?: string;
          marca_id: string;
          nome: string;
          tipo?: string;
        };
        Update: {
          ativa?: boolean;
          criado_em?: string;
          id?: string;
          marca_id?: string;
          nome?: string;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "empresas_marca_id_fkey";
            columns: ["marca_id"];
            isOneToOne: false;
            referencedRelation: "marcas";
            referencedColumns: ["id"];
          },
        ];
      };
      erros: {
        Row: {
          autor: string;
          codigo: string | null;
          criado_em: string;
          departamento: string | null;
          empresa_id: string | null;
          id: number;
          mensagem: string;
          tela: string;
          tipo: string;
          versao: string | null;
        };
        ComputedFields: never;
        Insert: {
          autor: string;
          codigo?: string | null;
          criado_em?: string;
          departamento?: string | null;
          empresa_id?: string | null;
          id?: never;
          mensagem: string;
          tela: string;
          tipo: string;
          versao?: string | null;
        };
        Update: {
          autor?: string;
          codigo?: string | null;
          criado_em?: string;
          departamento?: string | null;
          empresa_id?: string | null;
          id?: never;
          mensagem?: string;
          tela?: string;
          tipo?: string;
          versao?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "erros_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      etiquetas: {
        Row: {
          cor: string | null;
          empresa_id: string | null;
          grupo: string | null;
          id: string;
          nome: string;
        };
        ComputedFields: never;
        Insert: {
          cor?: string | null;
          empresa_id?: string | null;
          grupo?: string | null;
          id?: string;
          nome: string;
        };
        Update: {
          cor?: string | null;
          empresa_id?: string | null;
          grupo?: string | null;
          id?: string;
          nome?: string;
        };
        Relationships: [
          {
            foreignKeyName: "etiquetas_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      funil_checklist: {
        Row: {
          funil_id: string;
          id: string;
          ordem: number;
          texto: string;
        };
        ComputedFields: never;
        Insert: {
          funil_id: string;
          id?: string;
          ordem?: number;
          texto: string;
        };
        Update: {
          funil_id?: string;
          id?: string;
          ordem?: number;
          texto?: string;
        };
        Relationships: [
          {
            foreignKeyName: "funil_checklist_funil_id_fkey";
            columns: ["funil_id"];
            isOneToOne: false;
            referencedRelation: "funis";
            referencedColumns: ["id"];
          },
        ];
      };
      funil_etapas: {
        Row: {
          automatica: boolean;
          avisa_anuncios: boolean;
          chance: number | null;
          chave: string | null;
          exige_data: boolean;
          funil_id: string;
          id: string;
          nome: string;
          ordem: number;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          automatica?: boolean;
          avisa_anuncios?: boolean;
          chance?: number | null;
          chave?: string | null;
          exige_data?: boolean;
          funil_id: string;
          id?: string;
          nome: string;
          ordem: number;
          tipo?: string;
        };
        Update: {
          automatica?: boolean;
          avisa_anuncios?: boolean;
          chance?: number | null;
          chave?: string | null;
          exige_data?: boolean;
          funil_id?: string;
          id?: string;
          nome?: string;
          ordem?: number;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "funil_etapas_funil_id_fkey";
            columns: ["funil_id"];
            isOneToOne: false;
            referencedRelation: "funis";
            referencedColumns: ["id"];
          },
        ];
      };
      funis: {
        Row: {
          ativo: boolean;
          empresa_id: string | null;
          id: string;
          modelo: string | null;
          nome: string;
          ordem: number;
          recusa_repetido: boolean;
          valor_por_produtos: boolean;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          empresa_id?: string | null;
          id?: string;
          modelo?: string | null;
          nome: string;
          ordem?: number;
          recusa_repetido?: boolean;
          valor_por_produtos?: boolean;
        };
        Update: {
          ativo?: boolean;
          empresa_id?: string | null;
          id?: string;
          modelo?: string | null;
          nome?: string;
          ordem?: number;
          recusa_repetido?: boolean;
          valor_por_produtos?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "funis_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      instrutor_contato: {
        Row: {
          cpf_cnpj: string | null;
          email: string | null;
          endereco: string | null;
          instrutor_id: string;
          telefone: string | null;
        };
        ComputedFields: never;
        Insert: {
          cpf_cnpj?: string | null;
          email?: string | null;
          endereco?: string | null;
          instrutor_id: string;
          telefone?: string | null;
        };
        Update: {
          cpf_cnpj?: string | null;
          email?: string | null;
          endereco?: string | null;
          instrutor_id?: string;
          telefone?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "instrutor_contato_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: true;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      instrutor_documentos: {
        Row: {
          arquivo: string | null;
          conferido: boolean;
          conferido_em: string | null;
          conferido_por: string | null;
          id: string;
          instrutor_id: string;
          tipo: string;
          validade: string | null;
        };
        ComputedFields: never;
        Insert: {
          arquivo?: string | null;
          conferido?: boolean;
          conferido_em?: string | null;
          conferido_por?: string | null;
          id?: string;
          instrutor_id: string;
          tipo: string;
          validade?: string | null;
        };
        Update: {
          arquivo?: string | null;
          conferido?: boolean;
          conferido_em?: string | null;
          conferido_por?: string | null;
          id?: string;
          instrutor_id?: string;
          tipo?: string;
          validade?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "instrutor_documentos_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      instrutor_pagamento: {
        Row: {
          chave_pix: string;
          instrutor_id: string;
        };
        ComputedFields: never;
        Insert: {
          chave_pix: string;
          instrutor_id: string;
        };
        Update: {
          chave_pix?: string;
          instrutor_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "instrutor_pagamento_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: true;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      instrutores: {
        Row: {
          antecedencia_horas: number;
          bairros: string[];
          categorias: string[];
          cidade: string;
          criado_em: string;
          empresa_id: string;
          entrevista_ok: boolean;
          etapa: string;
          foto_url: string | null;
          id: string;
          nome: string;
          nota: number | null;
        };
        ComputedFields: never;
        Insert: {
          antecedencia_horas?: number;
          bairros?: string[];
          categorias?: string[];
          cidade: string;
          criado_em?: string;
          empresa_id?: string;
          entrevista_ok?: boolean;
          etapa?: string;
          foto_url?: string | null;
          id?: string;
          nome: string;
          nota?: number | null;
        };
        Update: {
          antecedencia_horas?: number;
          bairros?: string[];
          categorias?: string[];
          cidade?: string;
          criado_em?: string;
          empresa_id?: string;
          entrevista_ok?: boolean;
          etapa?: string;
          foto_url?: string | null;
          id?: string;
          nome?: string;
          nota?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "instrutores_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      integracao_chaves: {
        Row: {
          cofre_id: string;
          integracao_id: string;
        };
        ComputedFields: never;
        Insert: {
          cofre_id: string;
          integracao_id: string;
        };
        Update: {
          cofre_id?: string;
          integracao_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "integracao_chaves_integracao_id_fkey";
            columns: ["integracao_id"];
            isOneToOne: true;
            referencedRelation: "integracoes";
            referencedColumns: ["id"];
          },
        ];
      };
      integracoes: {
        Row: {
          alterado_em: string;
          canal_id: string | null;
          empresa_id: string;
          id: string;
          id_externo: string | null;
          nome: string;
          situacao: string;
          tem_chave: boolean;
          tipo: string;
          ultimo_erro: string | null;
        };
        ComputedFields: never;
        Insert: {
          alterado_em?: string;
          canal_id?: string | null;
          empresa_id: string;
          id?: string;
          id_externo?: string | null;
          nome: string;
          situacao?: string;
          tem_chave?: boolean;
          tipo: string;
          ultimo_erro?: string | null;
        };
        Update: {
          alterado_em?: string;
          canal_id?: string | null;
          empresa_id?: string;
          id?: string;
          id_externo?: string | null;
          nome?: string;
          situacao?: string;
          tem_chave?: boolean;
          tipo?: string;
          ultimo_erro?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "integracoes_canal_id_empresa_id_fkey";
            columns: ["canal_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "canais";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "integracoes_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      ligacoes: {
        Row: {
          atendida_em: string | null;
          autor: string | null;
          canal_id: string;
          contato_id: string;
          direcao: string;
          empresa_id: string;
          fim: string | null;
          id: string;
          inicio: string;
          situacao: string;
        };
        ComputedFields: never;
        Insert: {
          atendida_em?: string | null;
          autor?: string | null;
          canal_id: string;
          contato_id: string;
          direcao: string;
          empresa_id: string;
          fim?: string | null;
          id?: string;
          inicio?: string;
          situacao?: string;
        };
        Update: {
          atendida_em?: string | null;
          autor?: string | null;
          canal_id?: string;
          contato_id?: string;
          direcao?: string;
          empresa_id?: string;
          fim?: string | null;
          id?: string;
          inicio?: string;
          situacao?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ligacoes_canal_id_empresa_id_fkey";
            columns: ["canal_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "canais";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "ligacoes_contato_id_empresa_id_fkey";
            columns: ["contato_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "ligacoes_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      marcas: {
        Row: {
          ativa: boolean;
          cor_destaque: string | null;
          cor_principal: string | null;
          cor_texto_destaque: string | null;
          endereco: string | null;
          fonte: string | null;
          gerencia_crm: boolean;
          id: string;
          logo_url: string | null;
          nome: string;
        };
        ComputedFields: never;
        Insert: {
          ativa?: boolean;
          cor_destaque?: string | null;
          cor_principal?: string | null;
          cor_texto_destaque?: string | null;
          endereco?: string | null;
          fonte?: string | null;
          gerencia_crm?: boolean;
          id: string;
          logo_url?: string | null;
          nome: string;
        };
        Update: {
          ativa?: boolean;
          cor_destaque?: string | null;
          cor_principal?: string | null;
          cor_texto_destaque?: string | null;
          endereco?: string | null;
          fonte?: string | null;
          gerencia_crm?: boolean;
          id?: string;
          logo_url?: string | null;
          nome?: string;
        };
        Relationships: [];
      };
      mensagens: {
        Row: {
          arquivo: string | null;
          arquivo_nome: string | null;
          arquivo_tipo: string | null;
          autor: string | null;
          canal_id: string;
          conversa_id: string;
          criado_em: string;
          direcao: string;
          erro: string | null;
          id: string;
          id_externo: string | null;
          reservada_em: string | null;
          situacao: string;
          texto: string | null;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          arquivo?: string | null;
          arquivo_nome?: string | null;
          arquivo_tipo?: string | null;
          autor?: string | null;
          canal_id: string;
          conversa_id: string;
          criado_em?: string;
          direcao: string;
          erro?: string | null;
          id?: string;
          id_externo?: string | null;
          reservada_em?: string | null;
          situacao?: string;
          texto?: string | null;
          tipo?: string;
        };
        Update: {
          arquivo?: string | null;
          arquivo_nome?: string | null;
          arquivo_tipo?: string | null;
          autor?: string | null;
          canal_id?: string;
          conversa_id?: string;
          criado_em?: string;
          direcao?: string;
          erro?: string | null;
          id?: string;
          id_externo?: string | null;
          reservada_em?: string | null;
          situacao?: string;
          texto?: string | null;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mensagens_canal_id_fkey";
            columns: ["canal_id"];
            isOneToOne: false;
            referencedRelation: "canais";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mensagens_conversa_id_fkey";
            columns: ["conversa_id"];
            isOneToOne: false;
            referencedRelation: "conversas";
            referencedColumns: ["id"];
          },
        ];
      };
      modelos_mensagem: {
        Row: {
          canal_id: string | null;
          corpo: string;
          empresa_id: string;
          id: string;
          idioma: string;
          nome: string;
          situacao: string;
        };
        ComputedFields: never;
        Insert: {
          canal_id?: string | null;
          corpo: string;
          empresa_id: string;
          id?: string;
          idioma?: string;
          nome: string;
          situacao?: string;
        };
        Update: {
          canal_id?: string | null;
          corpo?: string;
          empresa_id?: string;
          id?: string;
          idioma?: string;
          nome?: string;
          situacao?: string;
        };
        Relationships: [
          {
            foreignKeyName: "modelos_mensagem_canal_id_empresa_id_fkey";
            columns: ["canal_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "canais";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "modelos_mensagem_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      modulos: {
        Row: {
          descricao: string | null;
          id: string;
          nome: string;
          ordem: number;
          pronto: boolean;
        };
        ComputedFields: never;
        Insert: {
          descricao?: string | null;
          id: string;
          nome: string;
          ordem: number;
          pronto?: boolean;
        };
        Update: {
          descricao?: string | null;
          id?: string;
          nome?: string;
          ordem?: number;
          pronto?: boolean;
        };
        Relationships: [];
      };
      negocio_checklist: {
        Row: {
          feito_em: string;
          feito_por: string | null;
          funil_id: string;
          item_id: string;
          negocio_id: string;
        };
        ComputedFields: never;
        Insert: {
          feito_em?: string;
          feito_por?: string | null;
          funil_id: string;
          item_id: string;
          negocio_id: string;
        };
        Update: {
          feito_em?: string;
          feito_por?: string | null;
          funil_id?: string;
          item_id?: string;
          negocio_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "negocio_checklist_item_id_funil_id_fkey";
            columns: ["item_id", "funil_id"];
            isOneToOne: false;
            referencedRelation: "funil_checklist";
            referencedColumns: ["id", "funil_id"];
          },
          {
            foreignKeyName: "negocio_checklist_negocio_id_funil_id_fkey";
            columns: ["negocio_id", "funil_id"];
            isOneToOne: false;
            referencedRelation: "negocios";
            referencedColumns: ["id", "funil_id"];
          },
        ];
      };
      negocio_etiquetas: {
        Row: {
          empresa_id: string;
          etiqueta_id: string;
          negocio_id: string;
        };
        ComputedFields: never;
        Insert: {
          empresa_id: string;
          etiqueta_id: string;
          negocio_id: string;
        };
        Update: {
          empresa_id?: string;
          etiqueta_id?: string;
          negocio_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "negocio_etiquetas_etiqueta_id_empresa_id_fkey";
            columns: ["etiqueta_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "etiquetas";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "negocio_etiquetas_negocio_id_empresa_id_fkey";
            columns: ["negocio_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "negocios";
            referencedColumns: ["id", "empresa_id"];
          },
        ];
      };
      negocio_historico: {
        Row: {
          autor: string | null;
          criado_em: string;
          id: string;
          negocio_id: string;
          texto: string;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          autor?: string | null;
          criado_em?: string;
          id?: string;
          negocio_id: string;
          texto: string;
          tipo?: string;
        };
        Update: {
          autor?: string | null;
          criado_em?: string;
          id?: string;
          negocio_id?: string;
          texto?: string;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "negocio_historico_negocio_id_fkey";
            columns: ["negocio_id"];
            isOneToOne: false;
            referencedRelation: "negocios";
            referencedColumns: ["id"];
          },
        ];
      };
      negocio_produtos: {
        Row: {
          empresa_id: string;
          negocio_id: string;
          preco: number;
          produto_id: string;
          quantidade: number;
        };
        ComputedFields: never;
        Insert: {
          empresa_id: string;
          negocio_id: string;
          preco: number;
          produto_id: string;
          quantidade?: number;
        };
        Update: {
          empresa_id?: string;
          negocio_id?: string;
          preco?: number;
          produto_id?: string;
          quantidade?: number;
        };
        Relationships: [
          {
            foreignKeyName: "negocio_produtos_negocio_id_empresa_id_fkey";
            columns: ["negocio_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "negocios";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "negocio_produtos_produto_id_empresa_id_fkey";
            columns: ["produto_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "produtos";
            referencedColumns: ["id", "empresa_id"];
          },
        ];
      };
      negocios: {
        Row: {
          campos: NonNullable<Json>;
          contato_id: string;
          criado_em: string;
          empresa_id: string;
          etapa_desde: string;
          etapa_id: string;
          fechado_em: string | null;
          funil_id: string;
          id: string;
          motivo_perda: string | null;
          prioridade: string;
          proximo_contato: string | null;
          responsavel: string | null;
          situacao: string;
          titulo: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          campos?: NonNullable<Json>;
          contato_id: string;
          criado_em?: string;
          empresa_id: string;
          etapa_desde?: string;
          etapa_id: string;
          fechado_em?: string | null;
          funil_id: string;
          id?: string;
          motivo_perda?: string | null;
          prioridade?: string;
          proximo_contato?: string | null;
          responsavel?: string | null;
          situacao?: string;
          titulo: string;
          valor?: number;
        };
        Update: {
          campos?: NonNullable<Json>;
          contato_id?: string;
          criado_em?: string;
          empresa_id?: string;
          etapa_desde?: string;
          etapa_id?: string;
          fechado_em?: string | null;
          funil_id?: string;
          id?: string;
          motivo_perda?: string | null;
          prioridade?: string;
          proximo_contato?: string | null;
          responsavel?: string | null;
          situacao?: string;
          titulo?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "negocios_contato_id_empresa_id_fkey";
            columns: ["contato_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "negocios_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "negocios_etapa_id_funil_id_fkey";
            columns: ["etapa_id", "funil_id"];
            isOneToOne: false;
            referencedRelation: "funil_etapas";
            referencedColumns: ["id", "funil_id"];
          },
          {
            foreignKeyName: "negocios_funil_id_empresa_id_fkey";
            columns: ["funil_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "funis";
            referencedColumns: ["id", "empresa_id"];
          },
        ];
      };
      pacote_repasse: {
        Row: {
          pacote_id: string;
          percentual_instrutor: number;
          valor_aula_instrutor: number;
        };
        ComputedFields: never;
        Insert: {
          pacote_id: string;
          percentual_instrutor: number;
          valor_aula_instrutor: number;
        };
        Update: {
          pacote_id?: string;
          percentual_instrutor?: number;
          valor_aula_instrutor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "pacote_repasse_pacote_id_fkey";
            columns: ["pacote_id"];
            isOneToOne: true;
            referencedRelation: "pacotes";
            referencedColumns: ["id"];
          },
        ];
      };
      pacotes: {
        Row: {
          aulas: number;
          cobranca_id: string | null;
          contato_id: string;
          criado_em: string;
          empresa_id: string;
          forma: string;
          id: string;
          instrutor_id: string;
          negocio_id: string;
          pago_em: string | null;
          preco_total: number;
          status: string;
          tabela_id: string;
          valido_ate: string | null;
          vendido_por: string | null;
        };
        ComputedFields: never;
        Insert: {
          aulas: number;
          cobranca_id?: string | null;
          contato_id: string;
          criado_em?: string;
          empresa_id?: string;
          forma: string;
          id?: string;
          instrutor_id: string;
          negocio_id: string;
          pago_em?: string | null;
          preco_total: number;
          status?: string;
          tabela_id: string;
          valido_ate?: string | null;
          vendido_por?: string | null;
        };
        Update: {
          aulas?: number;
          cobranca_id?: string | null;
          contato_id?: string;
          criado_em?: string;
          empresa_id?: string;
          forma?: string;
          id?: string;
          instrutor_id?: string;
          negocio_id?: string;
          pago_em?: string | null;
          preco_total?: number;
          status?: string;
          tabela_id?: string;
          valido_ate?: string | null;
          vendido_por?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "pacotes_contato_id_fkey";
            columns: ["contato_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pacotes_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pacotes_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pacotes_negocio_id_contato_id_fkey";
            columns: ["negocio_id", "contato_id"];
            isOneToOne: false;
            referencedRelation: "negocios";
            referencedColumns: ["id", "contato_id"];
          },
          {
            foreignKeyName: "pacotes_tabela_id_fkey";
            columns: ["tabela_id"];
            isOneToOne: false;
            referencedRelation: "tabela_pacotes";
            referencedColumns: ["id"];
          },
        ];
      };
      pedidos_remarcacao: {
        Row: {
          aula_id: string;
          criado_em: string;
          fim: string;
          id: string;
          inicio: string;
          motivo: string;
          pedido_por: string;
          respondido_em: string | null;
          respondido_por: string | null;
          resposta: string | null;
          situacao: string;
        };
        ComputedFields: never;
        Insert: {
          aula_id: string;
          criado_em?: string;
          fim: string;
          id?: string;
          inicio: string;
          motivo: string;
          pedido_por: string;
          respondido_em?: string | null;
          respondido_por?: string | null;
          resposta?: string | null;
          situacao?: string;
        };
        Update: {
          aula_id?: string;
          criado_em?: string;
          fim?: string;
          id?: string;
          inicio?: string;
          motivo?: string;
          pedido_por?: string;
          respondido_em?: string | null;
          respondido_por?: string | null;
          resposta?: string | null;
          situacao?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pedidos_remarcacao_aula_id_fkey";
            columns: ["aula_id"];
            isOneToOne: false;
            referencedRelation: "aulas";
            referencedColumns: ["id"];
          },
        ];
      };
      procura_sem_instrutor: {
        Row: {
          cambio: string | null;
          categoria: string | null;
          cidade: string;
          contato_id: string | null;
          criado_em: string;
          empresa_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          cambio?: string | null;
          categoria?: string | null;
          cidade: string;
          contato_id?: string | null;
          criado_em?: string;
          empresa_id?: string;
          id?: string;
        };
        Update: {
          cambio?: string | null;
          categoria?: string | null;
          cidade?: string;
          contato_id?: string | null;
          criado_em?: string;
          empresa_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "procura_sem_instrutor_contato_id_fkey";
            columns: ["contato_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "procura_sem_instrutor_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      produtos: {
        Row: {
          ativo: boolean;
          empresa_id: string;
          id: string;
          nome: string;
          preco: number;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          empresa_id: string;
          id?: string;
          nome: string;
          preco?: number;
        };
        Update: {
          ativo?: boolean;
          empresa_id?: string;
          id?: string;
          nome?: string;
          preco?: number;
        };
        Relationships: [
          {
            foreignKeyName: "produtos_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      profissionais: {
        Row: {
          ativo: boolean;
          email: string | null;
          empresa_id: string;
          id: string;
          nome: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          email?: string | null;
          empresa_id: string;
          id?: string;
          nome: string;
        };
        Update: {
          ativo?: boolean;
          email?: string | null;
          empresa_id?: string;
          id?: string;
          nome?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profissionais_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      profissional_horarios: {
        Row: {
          dia_semana: number;
          fim: string;
          id: string;
          inicio: string;
          profissional_id: string;
        };
        ComputedFields: never;
        Insert: {
          dia_semana: number;
          fim: string;
          id?: string;
          inicio: string;
          profissional_id: string;
        };
        Update: {
          dia_semana?: number;
          fim?: string;
          id?: string;
          inicio?: string;
          profissional_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profissional_horarios_profissional_id_fkey";
            columns: ["profissional_id"];
            isOneToOne: false;
            referencedRelation: "profissionais";
            referencedColumns: ["id"];
          },
        ];
      };
      regras_aula: {
        Row: {
          empresa_id: string;
          prazo_cancelar_horas: number;
          prazo_remarcar_horas: number;
          tardia_consome: boolean;
        };
        ComputedFields: never;
        Insert: {
          empresa_id: string;
          prazo_cancelar_horas?: number;
          prazo_remarcar_horas?: number;
          tardia_consome?: boolean;
        };
        Update: {
          empresa_id?: string;
          prazo_cancelar_horas?: number;
          prazo_remarcar_horas?: number;
          tardia_consome?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "regras_aula_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: true;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      regras_repasse: {
        Row: {
          empresa_id: string;
          id: string;
          percentual_instrutor: number;
          vigente_desde: string;
        };
        ComputedFields: never;
        Insert: {
          empresa_id?: string;
          id?: string;
          percentual_instrutor: number;
          vigente_desde?: string;
        };
        Update: {
          empresa_id?: string;
          id?: string;
          percentual_instrutor?: number;
          vigente_desde?: string;
        };
        Relationships: [
          {
            foreignKeyName: "regras_repasse_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      repasse_itens: {
        Row: {
          aula_id: string;
          repasse_id: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          aula_id: string;
          repasse_id: string;
          valor: number;
        };
        Update: {
          aula_id?: string;
          repasse_id?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "repasse_itens_aula_id_fkey";
            columns: ["aula_id"];
            isOneToOne: true;
            referencedRelation: "aulas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "repasse_itens_repasse_id_fkey";
            columns: ["repasse_id"];
            isOneToOne: false;
            referencedRelation: "repasses";
            referencedColumns: ["id"];
          },
        ];
      };
      repasses: {
        Row: {
          aprovado_em: string | null;
          aprovado_por: string | null;
          comprovante: string | null;
          empresa_id: string;
          id: string;
          instrutor_id: string;
          pago_em: string | null;
          segunda: string;
          status: string;
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          aprovado_em?: string | null;
          aprovado_por?: string | null;
          comprovante?: string | null;
          empresa_id?: string;
          id?: string;
          instrutor_id: string;
          pago_em?: string | null;
          segunda: string;
          status?: string;
          valor?: number;
        };
        Update: {
          aprovado_em?: string | null;
          aprovado_por?: string | null;
          comprovante?: string | null;
          empresa_id?: string;
          id?: string;
          instrutor_id?: string;
          pago_em?: string | null;
          segunda?: string;
          status?: string;
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "repasses_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "repasses_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
      reunioes: {
        Row: {
          contato_id: string | null;
          criado_em: string;
          empresa_id: string;
          fim: string;
          id: string;
          inicio: string;
          local: string | null;
          observacao: string | null;
          realizada_em: string | null;
          responsavel: string;
          titulo: string;
        };
        ComputedFields: never;
        Insert: {
          contato_id?: string | null;
          criado_em?: string;
          empresa_id: string;
          fim: string;
          id?: string;
          inicio: string;
          local?: string | null;
          observacao?: string | null;
          realizada_em?: string | null;
          responsavel: string;
          titulo: string;
        };
        Update: {
          contato_id?: string | null;
          criado_em?: string;
          empresa_id?: string;
          fim?: string;
          id?: string;
          inicio?: string;
          local?: string | null;
          observacao?: string | null;
          realizada_em?: string | null;
          responsavel?: string;
          titulo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reunioes_contato_id_empresa_id_fkey";
            columns: ["contato_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "reunioes_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      servicos: {
        Row: {
          ativo: boolean;
          duracao_min: number;
          empresa_id: string;
          id: string;
          nome: string;
          preco: number | null;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          duracao_min?: number;
          empresa_id: string;
          id?: string;
          nome: string;
          preco?: number | null;
        };
        Update: {
          ativo?: boolean;
          duracao_min?: number;
          empresa_id?: string;
          id?: string;
          nome?: string;
          preco?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "servicos_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      setor_membros: {
        Row: {
          email: string;
          setor_id: string;
        };
        ComputedFields: never;
        Insert: {
          email: string;
          setor_id: string;
        };
        Update: {
          email?: string;
          setor_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "setor_membros_setor_id_fkey";
            columns: ["setor_id"];
            isOneToOne: false;
            referencedRelation: "setores";
            referencedColumns: ["id"];
          },
        ];
      };
      setores: {
        Row: {
          ativo: boolean;
          empresa_id: string | null;
          id: string;
          nome: string;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          empresa_id?: string | null;
          id?: string;
          nome: string;
        };
        Update: {
          ativo?: boolean;
          empresa_id?: string | null;
          id?: string;
          nome?: string;
        };
        Relationships: [
          {
            foreignKeyName: "setores_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      tabela_pacotes: {
        Row: {
          ativo: boolean;
          aulas: number;
          empresa_id: string;
          id: string;
          nome: string;
          preco: number;
          validade_meses: number;
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          aulas: number;
          empresa_id?: string;
          id?: string;
          nome: string;
          preco: number;
          validade_meses?: number;
        };
        Update: {
          ativo?: boolean;
          aulas?: number;
          empresa_id?: string;
          id?: string;
          nome?: string;
          preco?: number;
          validade_meses?: number;
        };
        Relationships: [
          {
            foreignKeyName: "tabela_pacotes_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
        ];
      };
      tarefas: {
        Row: {
          contato_id: string | null;
          criado_em: string;
          empresa_id: string;
          feita_em: string | null;
          id: string;
          negocio_id: string | null;
          responsavel: string;
          titulo: string;
          vence_em: string | null;
        };
        ComputedFields: never;
        Insert: {
          contato_id?: string | null;
          criado_em?: string;
          empresa_id: string;
          feita_em?: string | null;
          id?: string;
          negocio_id?: string | null;
          responsavel: string;
          titulo: string;
          vence_em?: string | null;
        };
        Update: {
          contato_id?: string | null;
          criado_em?: string;
          empresa_id?: string;
          feita_em?: string | null;
          id?: string;
          negocio_id?: string | null;
          responsavel?: string;
          titulo?: string;
          vence_em?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tarefas_contato_id_empresa_id_fkey";
            columns: ["contato_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "contatos";
            referencedColumns: ["id", "empresa_id"];
          },
          {
            foreignKeyName: "tarefas_empresa_id_fkey";
            columns: ["empresa_id"];
            isOneToOne: false;
            referencedRelation: "empresas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tarefas_negocio_id_empresa_id_fkey";
            columns: ["negocio_id", "empresa_id"];
            isOneToOne: false;
            referencedRelation: "negocios";
            referencedColumns: ["id", "empresa_id"];
          },
        ];
      };
      validacoes: {
        Row: {
          aconteceu: boolean;
          aula_id: string;
          autor: string;
          criado_em: string;
          id: string;
          lado: string;
          observacao: string | null;
        };
        ComputedFields: never;
        Insert: {
          aconteceu: boolean;
          aula_id: string;
          autor: string;
          criado_em?: string;
          id?: string;
          lado: string;
          observacao?: string | null;
        };
        Update: {
          aconteceu?: boolean;
          aula_id?: string;
          autor?: string;
          criado_em?: string;
          id?: string;
          lado?: string;
          observacao?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "validacoes_aula_id_fkey";
            columns: ["aula_id"];
            isOneToOne: false;
            referencedRelation: "aulas";
            referencedColumns: ["id"];
          },
        ];
      };
      veiculos: {
        Row: {
          ano: number;
          cambio: string | null;
          crlv_ok: boolean;
          crlv_validade: string | null;
          duplo_comando: boolean;
          estado_ok: boolean;
          faixa_ok: boolean;
          id: string;
          instrutor_id: string;
          modelo: string;
          placa: string | null;
          proprietario: string | null;
          seguro_ok: boolean;
          tipo: string;
        };
        ComputedFields: never;
        Insert: {
          ano: number;
          cambio?: string | null;
          crlv_ok?: boolean;
          crlv_validade?: string | null;
          duplo_comando?: boolean;
          estado_ok?: boolean;
          faixa_ok?: boolean;
          id?: string;
          instrutor_id: string;
          modelo: string;
          placa?: string | null;
          proprietario?: string | null;
          seguro_ok?: boolean;
          tipo: string;
        };
        Update: {
          ano?: number;
          cambio?: string | null;
          crlv_ok?: boolean;
          crlv_validade?: string | null;
          duplo_comando?: boolean;
          estado_ok?: boolean;
          faixa_ok?: boolean;
          id?: string;
          instrutor_id?: string;
          modelo?: string;
          placa?: string | null;
          proprietario?: string | null;
          seguro_ok?: boolean;
          tipo?: string;
        };
        Relationships: [
          {
            foreignKeyName: "veiculos_instrutor_id_fkey";
            columns: ["instrutor_id"];
            isOneToOne: false;
            referencedRelation: "instrutores";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      abrir_negocio: {
        Args: {
          p_contato: string;
          p_funil?: string;
          p_titulo?: string;
          p_valor?: number;
        };
        Returns: string;
      };
      aceitar_justificativa: { Args: { p_aula: string }; Returns: undefined };
      agenda_ocupada: {
        Args: { p_ate: string; p_de: string; p_instrutor: string };
        Returns: {
          fim: string;
          inicio: string;
        }[];
      };
      area_do: {
        Args: {
          p_cargo: string;
          p_perfil: Database["public"]["Enums"]["perfil"];
          p_setores: string[];
        };
        Returns: string[];
      };
      assumir_conversa: { Args: { p_conversa: string }; Returns: undefined };
      avancar_repasse: {
        Args: { p_comprovante?: string; p_repasse: string };
        Returns: string;
      };
      buscar_instrutores: {
        Args: {
          p_bairro?: string;
          p_cambio?: string;
          p_categoria: string;
          p_cidade: string;
        };
        Returns: {
          antecedencia_horas: number;
          bairros: string[];
          categorias: string[];
          cidade: string;
          foto_url: string;
          id: string;
          no_bairro: boolean;
          nome: string;
          nota: number;
          proximo_livre: string;
          veiculos: Json;
        }[];
      };
      cadastrar_aluno: {
        Args: {
          p_bairro?: string;
          p_cambio?: string;
          p_categoria?: string;
          p_cidade?: string;
          p_email?: string;
          p_horarios?: string;
          p_licenca?: boolean;
          p_modelos?: string;
          p_nome: string;
          p_observacao?: string;
          p_origem?: string;
          p_telefone: string;
        };
        Returns: string;
      };
      cadastrar_instrutor: {
        Args: {
          p_bairros: string[];
          p_categorias: string[];
          p_cidade: string;
          p_email?: string;
          p_nome: string;
          p_telefone: string;
        };
        Returns: string;
      };
      cancelar_aula: {
        Args: { p_aula: string; p_excecao?: boolean; p_motivo: string };
        Returns: string;
      };
      cancelar_venda: {
        Args: { p_motivo: string; p_pacote: string };
        Returns: undefined;
      };
      cargos_dos: {
        Args: { p_setores: string[] };
        Returns: Database["public"]["Enums"]["perfil"][];
      };
      chave_telefone: { Args: { t: string }; Returns: string };
      clientes_da_empresa: {
        Args: { p_empresa: string };
        Returns: {
          cidade: string;
          email: string;
          id: string;
          nome: string;
          primeira_compra: string;
          telefone: string;
          ultimo_contato: string;
        }[];
      };
      compras_da: {
        Args: { p_empresa: string };
        Returns: {
          contato_id: string;
          em: string;
        }[];
      };
      conferir_novo_horario: {
        Args: { p_aula: string; p_fim: string; p_inicio: string };
        Returns: undefined;
      };
      configura: { Args: { p_empresa: string }; Returns: boolean };
      confirmar_pagamento: {
        Args: { p_cobranca?: string; p_pacote: string };
        Returns: undefined;
      };
      coordena: { Args: { p_empresa: string }; Returns: string[] };
      criar_empresa_cliente: {
        Args: {
          p_admin_email: string;
          p_marca: string;
          p_modelo?: string;
          p_modulos: string[];
          p_nome: string;
        };
        Returns: string;
      };
      criar_funil: {
        Args: { p_empresa: string; p_modelo: string; p_nome?: string };
        Returns: string;
      };
      cuida_do_setor: {
        Args: { p_contato: string; p_empresa: string; p_responsavel: string };
        Returns: boolean;
      };
      departamentos_validos: { Args: { p: Json }; Returns: boolean };
      dirige: { Args: { p_empresa: string }; Returns: boolean };
      e_cliente: {
        Args: { p_contato: string; p_empresa: string };
        Returns: boolean;
      };
      em_suporte: { Args: { p_empresa: string }; Returns: boolean };
      empresa_do_funil: { Args: { p: string }; Returns: string };
      empresa_do_instrutor: { Args: { p: string }; Returns: string };
      empresa_do_profissional: { Args: { p: string }; Returns: string };
      empresa_do_setor: { Args: { p: string }; Returns: string };
      encerrar_conversa: { Args: { p_conversa: string }; Returns: undefined };
      encerrar_suporte: { Args: { p_pedido: string }; Returns: undefined };
      equipe_ativa: {
        Args: { p_email: string; p_empresa: string };
        Returns: boolean;
      };
      equipe_do_setor: {
        Args: { p_empresa: string };
        Returns: {
          email: string;
          setor: string;
        }[];
      };
      fechar_semana: { Args: { p_segunda: string }; Returns: number };
      guardar_chave: {
        Args: { p_chave: string; p_integracao: string };
        Returns: undefined;
      };
      instrutores_com_pendencia: {
        Args: Record<PropertyKey, never>;
        Returns: {
          faltam: string[];
          instrutor_id: string;
          nome: string;
        }[];
      };
      ler_chave: { Args: { p_integracao: string }; Returns: string };
      libera_acesso: {
        Args: {
          p_email: string;
          p_empresa: string;
          p_perfil: Database["public"]["Enums"]["perfil"];
        };
        Returns: boolean;
      };
      liberar_suporte: {
        Args: { p_horas?: number; p_pedido: string };
        Returns: string;
      };
      marcar_horario: {
        Args: {
          p_agenda: string;
          p_contato: string;
          p_fim?: string;
          p_inicio: string;
          p_negocio?: string;
          p_obs?: string;
          p_profissional: string;
          p_servico?: string;
        };
        Returns: string;
      };
      meu_contato: { Args: Record<PropertyKey, never>; Returns: string };
      meu_email: { Args: Record<PropertyKey, never>; Returns: string };
      meu_instrutor: { Args: Record<PropertyKey, never>; Returns: string };
      minhas_aulas: {
        Args: Record<PropertyKey, never>;
        Returns: {
          categoria: string;
          com_quem: string;
          fim: string;
          id: string;
          inicio: string;
          ja_respondi: boolean;
          local: string;
          status: string;
        }[];
      };
      minhas_empresas: {
        Args: Record<PropertyKey, never>;
        Returns: {
          area: string;
          cargo: string;
          departamentos: Json;
          empresa_id: string;
          marca: Json;
          modulos: string[];
          nivel: string;
          nome: string;
          perfil: Database["public"]["Enums"]["perfil"];
          setores: string[];
          tipo: string;
        }[];
      };
      modulo_ligado: {
        Args: { p_empresa: string; p_modulo: string };
        Returns: boolean;
      };
      mover_automatico: {
        Args: { p_chave: string; p_de?: string[]; p_negocio: string };
        Returns: undefined;
      };
      muda_contato: {
        Args: { p_empresa: string; p_responsavel: string };
        Returns: boolean;
      };
      normalizar: { Args: { t: string }; Returns: string };
      pedir_remarcacao: {
        Args: { p_aula: string; p_inicio: string; p_motivo: string };
        Returns: string;
      };
      pedir_suporte: {
        Args: { p_empresa: string; p_motivo: string };
        Returns: string;
      };
      pendencias_instrutor: { Args: { p: string }; Returns: string[] };
      perfis_liberados: {
        Args: { p_cargo: string; p_departamentos: Json; p_ver: boolean };
        Returns: Database["public"]["Enums"]["perfil"][];
      };
      pode: {
        Args: {
          p_empresa: string;
          p_perfis: Database["public"]["Enums"]["perfil"][];
        };
        Returns: boolean;
      };
      pode_aulas: {
        Args: {
          p_empresa: string;
          p_perfis: Database["public"]["Enums"]["perfil"][];
        };
        Returns: boolean;
      };
      pode_mod: {
        Args: {
          p_empresa: string;
          p_modulo: string;
          p_perfis: Database["public"]["Enums"]["perfil"][];
        };
        Returns: boolean;
      };
      propor_aula: {
        Args: {
          p_fim: string;
          p_inicio: string;
          p_local: string;
          p_pacote: string;
        };
        Returns: string;
      };
      proximo_livre: { Args: { p_instrutor: string }; Returns: string };
      registrar_erro: {
        Args: {
          p_codigo?: string;
          p_departamento: string;
          p_empresa: string;
          p_mensagem: string;
          p_tela: string;
          p_tipo: string;
          p_versao?: string;
        };
        Returns: undefined;
      };
      registrar_ocorrencia: {
        Args: { p_aula: string; p_motivo: string; p_status: string };
        Returns: undefined;
      };
      responder_aula: {
        Args: { p_aceita: boolean; p_aula: string; p_motivo?: string };
        Returns: undefined;
      };
      responder_remarcacao: {
        Args: { p_aceita: boolean; p_pedido: string; p_resposta?: string };
        Returns: undefined;
      };
      saldo_pacote: { Args: { p: string }; Returns: number };
      salvar_contato: {
        Args: {
          p_bairro?: string;
          p_cidade?: string;
          p_email?: string;
          p_empresa: string;
          p_nome: string;
          p_origem?: string;
          p_telefone?: string;
        };
        Returns: string;
      };
      sem_dados: { Args: { p: string }; Returns: string };
      servidor_whatsapp: { Args: { p: Json; p_acao: string }; Returns: Json };
      sou_da_empresa: { Args: { p_empresa: string }; Returns: boolean };
      sou_equipe: { Args: { p_empresa: string }; Returns: boolean };
      sou_gestor: { Args: Record<PropertyKey, never>; Returns: boolean };
      sou_servidor: { Args: { p_uso: string }; Returns: boolean };
      sou_super: { Args: Record<PropertyKey, never>; Returns: boolean };
      supervisiona: {
        Args: { p_email: string; p_empresa: string };
        Returns: boolean;
      };
      totais_da_empresa: {
        Args: { p_ate: string; p_de: string; p_empresa: string };
        Returns: {
          grupo: string;
          nome: string;
          total: number;
          valor: number;
        }[];
      };
      transferir_conversa: {
        Args: {
          p_atendente: string;
          p_conversa: string;
          p_motivo: string;
          p_setor: string;
        };
        Returns: undefined;
      };
      validar_aula: {
        Args: { p_aconteceu: boolean; p_aula: string; p_obs?: string };
        Returns: string;
      };
      ve_contato: {
        Args: { p_empresa: string; p_responsavel: string };
        Returns: boolean;
      };
      ve_conversa: {
        Args: { p_atendente: string; p_empresa: string; p_setor: string };
        Returns: boolean;
      };
      vender_pacote: {
        Args: {
          p_forma: string;
          p_instrutor: string;
          p_negocio: string;
          p_tabela: string;
        };
        Returns: string;
      };
      whatsapp_anexar: {
        Args: { p_canal: string; p_mensagem: string; p_tipo: string };
        Returns: string;
      };
      whatsapp_avanca: {
        Args: { p_de: string; p_para: string };
        Returns: boolean;
      };
      whatsapp_concluir: {
        Args: {
          p_erro?: string;
          p_id_externo?: string;
          p_liberar?: boolean;
          p_mensagem: string;
          p_situacao: string;
        };
        Returns: undefined;
      };
      whatsapp_conexao: {
        Args: {
          p_canal: string;
          p_motivo?: string;
          p_numero?: string;
          p_situacao: string;
        };
        Returns: undefined;
      };
      whatsapp_guardar_chaves: {
        Args: {
          p_canal: string;
          p_chaves: string;
          p_id_externo: string;
          p_provedor: string;
        };
        Returns: undefined;
      };
      whatsapp_ler_chaves: { Args: { p_canal: string }; Returns: string };
      whatsapp_receber: {
        Args: {
          p_arquivo_nome?: string;
          p_canal: string;
          p_conversa_externa: string;
          p_direcao: string;
          p_enviada_em: string;
          p_id_externo: string;
          p_nome: string;
          p_origem?: string;
          p_rastreio?: string;
          p_telefone: string;
          p_texto: string;
          p_tipo: string;
        };
        Returns: {
          id: string;
          nova: boolean;
        }[];
      };
      whatsapp_reservar: {
        Args: { p_mensagem: string };
        Returns: {
          arquivo: string;
          arquivo_nome: string;
          canal_id: string;
          destino: string;
          texto: string;
          tipo: string;
        }[];
      };
      whatsapp_situacao: {
        Args: {
          p_canal: string;
          p_erro?: string;
          p_ids: string[];
          p_rastreio?: string;
          p_situacao: string;
        };
        Returns: number;
      };
    };
    Enums: {
      perfil:
        | "super"
        | "gestor_crm"
        | "admin"
        | "comercial"
        | "suporte"
        | "financeiro"
        | "instrutor"
        | "aluno"
        | "gestor_comercial"
        | "trafego"
        | "estrategista"
        | "consultor"
        | "socio"
        | "supervisor"
        | "cs"
        | "social_media"
        | "treinador"
        | "personalizado";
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
      perfil: [
        "super",
        "gestor_crm",
        "admin",
        "comercial",
        "suporte",
        "financeiro",
        "instrutor",
        "aluno",
        "gestor_comercial",
        "trafego",
        "estrategista",
        "consultor",
        "socio",
        "supervisor",
        "cs",
        "social_media",
        "treinador",
        "personalizado",
      ],
    },
  },
} as const;
