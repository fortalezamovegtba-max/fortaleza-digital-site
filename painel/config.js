/* Configuração do painel da Fortaleza Digital Security. A chave abaixo é a chave PÚBLICA (anon); a segurança está nas regras do banco. */
window.PAINEL = {
  site: "digital", nome: "Fortaleza Digital Security",
  supabaseUrl: "https://xefeimjmvofeujcqlnuv.supabase.co", anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhlZmVpbWptdm9mZXVqY3FsbnV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5MTc3MjEsImV4cCI6MjEwOTQ5MzcyMX0.tUG3lRZ2QpOUTvnNl7zN-qbRCjlpv-y0VBz-uK1fEvA", bucket: "site-fotos",
  siteUrl: "https://fortalezadigitalsecurity.com.br/",
  cores: { cor: "#061a4a", destaque: "#0059d1", "sobre-cor": "#ffffff" },
  textos: [
    { grupo: "Topo da página", campos: [
      { k: "hero_eyebrow", rotulo: "Frase pequena acima do título", opcional: true, max: 80, padrao: "Fortaleza Digital Security" },
      { k: "hero_titulo", rotulo: "Título principal", max: 140, padrao: "Sites e sistemas que *protegem* e vendem por você", dica: "Coloque *asteriscos* em volta da palavra que deve aparecer colorida." },
      { k: "hero_descricao", rotulo: "Frase de apoio", linhas: 3, max: 300, padrao: "Segurança digital, criação de sites e aplicativos sob medida para o seu negócio — construído com responsabilidade, do primeiro código à entrega final." },
      { k: "hero_botao", rotulo: "Texto do botão principal", max: 40, padrao: "Entre em contato conosco!" }
    ] },
    { grupo: "Contato", campos: [
      { k: "whatsapp", rotulo: "WhatsApp da empresa", tipo: "telefone", max: 22, padrao: "5564992660010", dica: "Digite com DDD. O botão flutuante e os botões de compra usam este número." },
      { k: "email", rotulo: "E-mail de contato", tipo: "email", max: 120, padrao: "fortalezadigitalsecurity@gmail.com" },
      { k: "contato_texto", rotulo: "Frase da seção Contato", linhas: 2, max: 200, padrao: "Me conta o que você precisa e eu retorno com uma proposta." },
      { k: "form_titulo", rotulo: "Título do formulário de contato", max: 80, padrao: "Prefere que a gente te chame?" },
      { k: "form_texto", rotulo: "Frase do formulário de contato", linhas: 2, max: 200, padrao: "Deixe seu nome e um telefone ou e-mail. Eu respondo pelo WhatsApp ou e-mail." }
    ] }
  ],
  fotos: [ { grupo: "banner", rotulo: "Banner do topo (opcional)", max: 1, maxLado: 1800, dica: "Imagem larga que aparece abaixo do menu. Sem foto, não aparece nada." } ],
  colecoes: [
    { id: "servicos", rotulo: "Serviços", singular: "serviço", ajuda: "Os cartões da seção “Nossos serviços”. Use as setas para mudar a ordem.",
      campos: [
        { k: "titulo", rotulo: "Nome do serviço", max: 90, obrigatorio: true },
        { k: "texto", rotulo: "Descrição", linhas: 4, max: 400 }
      ] },
    { id: "portfolio", rotulo: "Portfólio", singular: "projeto", fotos: 10, maxLado: 1600, ajuda: "Projetos feitos. A primeira foto é a capa; ao tocar no cartão, o cliente vê todas as fotos.",
      campos: [
        { k: "titulo", rotulo: "Nome do projeto", max: 120, obrigatorio: true },
        { k: "texto", rotulo: "Descrição", linhas: 8, max: 3000 }
      ] },
    { id: "apps", rotulo: "Aplicativos", singular: "aplicativo", fotos: 8, maxLado: 1400,
      ajuda: "Aplicativos à venda. A primeira foto é o ícone do app; as outras são os prints. O botão de compra abre o WhatsApp da empresa.",
      campos: [
        { k: "titulo", rotulo: "Nome do aplicativo", max: 80, obrigatorio: true },
        { k: "texto", rotulo: "Descrição", linhas: 6, max: 2000 },
        { k: "preco", rotulo: "Preço", max: 30, dica: "Exemplo: R$ 150,00. Escreva Grátis se for de graça. Em branco aparece “Consulte”." },
        { k: "extra.preco_detalhe", rotulo: "Detalhe do preço (opcional)", max: 80, dica: "Exemplo: pagamento único, ou por mês." },
        { k: "extra.versao", rotulo: "Versão (opcional)", max: 20 },
        { k: "link", rotulo: "Link para baixar o APK (opcional)", tipo: "url", max: 400, dica: "Cole o link completo (https://...). Em branco, o botão “Baixar APK” não aparece." }
      ] },
    { id: "equipe", rotulo: "Equipe", singular: "pessoa", fotos: 1, maxLado: 800, ajuda: "Quem atende os clientes. A seção só aparece se tiver alguém marcado como “Aparece no site”.",
      campos: [
        { k: "titulo", rotulo: "Nome", max: 80, obrigatorio: true },
        { k: "subtitulo", rotulo: "Cargo", max: 80 },
        { k: "extra.whatsapp", rotulo: "WhatsApp (opcional)", tipo: "telefone", max: 22 },
        { k: "extra.email", rotulo: "E-mail (opcional)", tipo: "email", max: 120 }
      ] }
  ],
  secoes: [
    { id: "servicos", rotulo: "Serviços" },
    { id: "portfolio", rotulo: "Portfólio" },
    { id: "aplicativos", rotulo: "Aplicativos" },
    { id: "equipe", rotulo: "Equipe" },
    { id: "contato", rotulo: "Contato", fixa: true }
  ]
};
