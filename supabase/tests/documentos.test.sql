-- Dados da entidade, anexos, documentos e arquivos (Etapa 2e). Tudo fictício, ROLLBACK no fim.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

create function public.tst_id(p text) returns uuid language sql immutable as
  $$ select ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function public.tst_entrar(p text, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', public.tst_id(p),
    'role', 'authenticated', 'session_id', public.tst_id(p), 'aal', p_aal)::text, true);
$$;
grant execute on function public.tst_id(text), public.tst_entrar(text, text) to authenticated;

select ok(not has_function_privilege('anon', f, 'execute'), 'anon não executa ' || f)
from unnest(array['public.alterar_identificacao(text, text)',
                  'public.emitir_documento(text, text, uuid, text, text)']) f;
select results_eq($$select public from storage.buckets where id = 'anexos'$$, array[false], 'balde de anexos é privado');

-- a1 administrador, a2 responsável, b1 administrador de outra entidade.
insert into auth.users (id, email)
select public.tst_id(p), p || '@exemplo.test' from unnest(array['a1', 'a2', 'b1']) p;
insert into auth.sessions (id, user_id)
select public.tst_id(p), public.tst_id(p) from unnest(array['a1', 'a2', 'b1']) p;
insert into public.municipios values ('996', 'Município Fictício');
insert into public.entidades (id, municipio_codigo, tipo, nome, cnpj, sigla, situacao) values
  (public.tst_id('0a'), '996', 'P', 'Prefeitura Fictícia A', '00000000000606', 'AAA', 'ativa'),
  (public.tst_id('0b'), '996', 'C', 'Câmara Fictícia B', '00000000000787', 'BBB', 'ativa');
insert into public.unidades (id, entidade_id, nome) values (public.tst_id('d1'), public.tst_id('0a'), 'Saúde');
insert into public.usuarios (id, entidade_id, codigo_acesso, nome, troca_senha_obrigatoria) values
  (public.tst_id('a1'), public.tst_id('0a'), 'AAA-0001', 'Pessoa a1', false),
  (public.tst_id('a2'), public.tst_id('0a'), 'AAA-0002', 'Pessoa a2', false),
  (public.tst_id('b1'), public.tst_id('0b'), 'BBB-0001', 'Pessoa b1', false);
insert into public.vinculos (entidade_id, usuario_id, unidade_id, papel) values
  (public.tst_id('0a'), public.tst_id('a1'), null, 'administrador'),
  (public.tst_id('0a'), public.tst_id('a2'), public.tst_id('d1'), 'responsavel_transporte'),
  (public.tst_id('0b'), public.tst_id('b1'), null, 'administrador');

create function public.tst_anexar(p_entidade text, p_categoria text, p_arquivo text) returns void language sql as $$
  insert into public.anexos (entidade_id, dono_tipo, dono_id, categoria, nome_arquivo, tipo, tamanho, sha256, caminho)
  values (public.tst_id(p_entidade), 'entidade', public.tst_id(p_entidade), p_categoria, 'ficticio.pdf',
          'application/pdf', 10, repeat('a', 64), public.tst_id(p_entidade) || '/' || p_arquivo);
$$;
grant execute on function public.tst_anexar(text, text, text) to authenticated;

set local role authenticated;

-- Administrador da entidade A.
select public.tst_entrar('a1', 'aal2');
select lives_ok($$insert into public.entidade_dados (entidade_id, codigo_sim, responsavel_nome, responsavel_cargo,
  responsavel_cpf, responsavel_email, responsavel_telefone, portaria_numero, portaria_data)
  values (public.tst_id('0a'), '2043', 'Pessoa Fictícia', 'Prefeita', '11111111111', 'gabinete@exemplo.test',
          '8835001200', '045/2026', '2026-01-05')$$, 'administrador grava os dados');
select lives_ok($$insert into public.entidade_timbrado (entidade_id, linha2, rodape)
  values (public.tst_id('0a'), 'Secretaria Fictícia', 'Rua Fictícia, 1')$$, 'administrador grava o timbrado');
select lives_ok($$select public.alterar_identificacao('Prefeitura Fictícia A Nova', '00000000000606')$$, 'altera o nome');
select lives_ok($$select public.tst_anexar('0a', 'brasao', 'um')$$, 'anexa o brasão');
select lives_ok($$select public.tst_anexar('0a', 'portaria', 'dois')$$, 'anexa a portaria');
select throws_ok($$select public.tst_anexar('0b', 'brasao', 'tres')$$, '42501', null, 'não anexa em outra entidade');
select throws_ok($$insert into public.anexos (entidade_id, dono_tipo, dono_id, categoria, nome_arquivo, tipo, tamanho, sha256, caminho)
  values (public.tst_id('0a'), 'entidade', public.tst_id('0a'), 'portaria', 'x', 'application/pdf', 10, repeat('a', 64),
          public.tst_id('0b') || '/x')$$, '23514', null, 'caminho é sempre da própria entidade');
select throws_ok($$update public.anexos set motivo_remocao = null where categoria = 'portaria'$$,
  '42501', null, 'remover pede motivo');
select lives_ok($$update public.anexos set motivo_remocao = 'arquivo errado' where categoria = 'portaria'$$, 'remove com motivo');
select throws_ok($$update public.anexos set motivo_remocao = 'outra vez' where categoria = 'portaria'$$,
  '42501', null, 'anexo removido não muda mais');
select throws_ok($$delete from public.anexos$$, '42501', null, 'anexo não se apaga');

-- Documentos: protocolo, versão e imutabilidade.
select is((public.emitir_documento('teste_timbrado', 'entidade', public.tst_id('0a'), 'Teste do timbrado')).protocolo,
  'AAA-' || extract(year from now() at time zone 'America/Fortaleza') || '-000001', 'primeiro protocolo do ano');
select is((public.emitir_documento('teste_timbrado', 'entidade', public.tst_id('0a'), 'Outro')).protocolo,
  'AAA-' || extract(year from now() at time zone 'America/Fortaleza') || '-000002', 'protocolo segue a contagem');
select is((public.emitir_documento('teste_timbrado', 'entidade', public.tst_id('0a'), 'Correção',
  (select protocolo from public.documentos where titulo = 'Outro'))).versao, 2, 'mesma numeração, versão 2');
select throws_ok($$select public.emitir_documento('teste_timbrado', 'entidade', public.tst_id('0b'), 'Invasão')$$,
  '42501', null, 'não emite para outra entidade');
select throws_ok($$select public.emitir_documento('teste_timbrado', 'veiculo', public.tst_id('0a'), 'Sem regra')$$,
  '42501', null, 'dono sem regra não emite');
select throws_ok($$update public.documentos set assinado_em = now() where titulo = 'Outro'$$,
  '42501', null, 'não assina sem PDF');
update public.documentos set caminho = public.tst_id('0a') || '/pdf1', sha256 = repeat('b', 64) where titulo = 'Outro';
select throws_ok($$update public.documentos set sha256 = repeat('c', 64) where titulo = 'Outro'$$,
  '42501', null, 'o PDF grava uma vez só');
select lives_ok($$update public.documentos set assinado_em = now() where titulo = 'Outro'$$, 'assina');
select throws_ok($$update public.documentos set assinado_em = null where titulo = 'Outro'$$,
  '42501', null, 'assinado não muda');
select throws_ok($$update public.documentos set titulo = 'x' where titulo = 'Outro'$$, '42501', null, 'título não muda');

-- Arquivos no Storage.
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id)
  values ('anexos', public.tst_id('0a') || '/um', public.tst_id('a1')::text)$$, 'administrador envia na pasta dele');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id)
  values ('anexos', public.tst_id('0b') || '/x', public.tst_id('a1')::text)$$, '42501', null, 'não envia na pasta de outra');

-- Responsável: vê brasão e timbrado, não vê portaria, dados pessoais nem documento da administração.
select public.tst_entrar('a2', 'aal1');
select results_eq($$select categoria from public.anexos$$, array['brasao'], 'responsável só vê a imagem do timbrado');
select isnt_empty($$select 1 from public.entidade_timbrado$$, 'responsável lê o timbrado');
select is_empty($$select 1 from public.entidade_dados$$, 'responsável não lê os dados do responsável');
select is_empty($$select 1 from public.documentos$$, 'responsável não lê documento da administração');
select isnt_empty($$select 1 from storage.objects where bucket_id = 'anexos'$$, 'responsável baixa o brasão');
select throws_ok($$select public.tst_anexar('0a', 'brasao', 'quatro')$$, '42501', null, 'responsável não anexa');
select throws_ok($$select public.alterar_identificacao('Outro Nome', '00000000000606')$$,
  '42501', null, 'responsável não altera o nome');

-- Outra entidade não vê nada da A.
select public.tst_entrar('b1', 'aal2');
select is_empty($$select 1 from public.entidade_dados$$, 'B não lê os dados da A');
select is_empty($$select 1 from public.entidade_timbrado$$, 'B não lê o timbrado da A');
select is_empty($$select 1 from public.anexos$$, 'B não lê anexo da A');
select is_empty($$select 1 from public.documentos$$, 'B não lê documento da A');
select is_empty($$select 1 from storage.objects where bucket_id = 'anexos'$$, 'B não lê arquivo da A');
select throws_ok($$select 1 from public.protocolos$$, '42501', null, 'contador não é exposto');

-- A trilha não guarda dado pessoal nem nome de arquivo.
reset role;
select is_empty($$select 1 from public.auditoria where alvo_tabela = 'entidade_dados'
  and depois ?| array['responsavel_nome', 'responsavel_cpf', 'responsavel_email', 'responsavel_telefone']$$,
  'trilha sem dado do responsável');
select is_empty($$select 1 from public.auditoria where alvo_tabela = 'anexos' and depois ? 'nome_arquivo'$$,
  'trilha sem nome de arquivo');
select isnt_empty($$select 1 from public.auditoria where alvo_tabela = 'documentos' and acao = 'documentos.insert'$$,
  'documento emitido fica na trilha');

select * from finish();
rollback;
