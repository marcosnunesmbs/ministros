import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/brand";
import { ContactLink, LegalPage, LegalSection, List } from "@/components/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: "Política de privacidade",
  description: `Quais dados o ${SITE_NAME} guarda, por quê, por quanto tempo e como exercer seus direitos pela LGPD.`,
  path: "/privacidade",
});

const a = "font-medium text-emerald-700 underline hover:no-underline";

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de privacidade"
      intro={
        <p>
          O {SITE_NAME} é um projeto lúdico e não oficial para montar um time de ministros. Coletamos{" "}
          <strong>só o necessário</strong> para a sua conta e o seu time funcionarem, seguindo a Lei Geral de Proteção
          de Dados (Lei nº 13.709/2018, LGPD). Não vendemos, não alugamos e não usamos seus dados para publicidade.
        </p>
      }
    >
      <LegalSection title="1. Quem é o responsável (controlador)">
        <p>
          O site é desenvolvido e mantido por mnunes.xyz, responsável pelo tratamento dos dados descritos aqui. Para
          qualquer assunto sobre seus dados, fale com a gente por <ContactLink />.
        </p>
      </LegalSection>

      <LegalSection title="2. O que coletamos">
        <p>
          <strong>Dados que você informa:</strong>
        </p>
        <List>
          <li>
            <strong>E-mail</strong>: para identificar sua conta, entrar no site e enviar o link de “esqueci minha senha”.
          </li>
          <li>
            <strong>Senha</strong>: guardada apenas como <em>hash</em> (bcrypt). Ninguém, nem a administração, consegue ver
            a senha.
          </li>
          <li>
            <strong>Nome</strong> (opcional): só aparece para você, no menu e em “Minha conta”.
          </li>
          <li>
            <strong>Seu time</strong>: quem você escalou em cada ministério.
          </li>
          <li>
            <strong>Figuras que você sugerir</strong>: nome, partido, estado e foto (quando informados ou vindos dos dados
            abertos da Câmara e do Senado).
          </li>
        </List>
        <p>
          <strong>Dados gerados pelo uso:</strong>
        </p>
        <List>
          <li>Datas de criação da conta, do último acesso, da última troca de senha e do aceite destes termos.</li>
          <li>
            Pedidos de redefinição de senha: data do pedido, validade (60 minutos) e se foi usado. O link em si não é
            guardado, só um código embaralhado (<em>hash</em>) dele.
          </li>
        </List>
        <p>
          <strong>O que não coletamos:</strong> CPF, telefone, endereço, localização precisa, histórico de navegação
          ligado à sua conta ou endereço IP guardado. As estatísticas de audiência (item 3) são anônimas e agregadas. O IP é usado só por alguns minutos, na memória do servidor, para limitar
          tentativas de login e cadastro (proteção contra abuso), e depois é descartado.
        </p>
      </LegalSection>

      <LegalSection title="3. Para que usamos e com qual base legal">
        <List>
          <li>
            <strong>Criar e manter sua conta, salvar e exibir seu time</strong>: execução do serviço que você pediu ao se
            cadastrar (LGPD, art. 7º, V).
          </li>
          <li>
            <strong>Segurança</strong> (limite de tentativas, verificação anti-robô, encerrar sessões): legítimo interesse
            em proteger você e o site (art. 7º, IX).
          </li>
          <li>
            <strong>E-mails</strong>: só os necessários à conta, como o de redefinição de senha. Não enviamos newsletter
            nem propaganda.
          </li>
          <li>
            <strong>Ranking e estatísticas</strong>: contamos as escalações de forma agregada (quantas pessoas escolheram
            cada figura). O ranking não mostra quem escolheu.
          </li>
          <li>
            <strong>Audiência do site</strong>: usamos o Umami, uma ferramenta de estatística instalada no nosso próprio
            servidor, para saber de forma agregada quantas visitas o site recebe, quais páginas são vistas e de onde as
            pessoas chegam (site de origem, links de campanha, país, tipo de aparelho e navegador). Ela não usa cookies,
            não guarda seu IP e não liga as visitas à sua conta: legítimo interesse em entender e melhorar o site (art.
            7º, IX).
          </li>
        </List>
      </LegalSection>

      <LegalSection title="4. O que fica público">
        <p>
          Seu time tem um link de compartilhamento (<code>/time/…</code>) que mostra apenas a escalação, sem seu e-mail
          nem seu nome. Quem tiver o link pode ver o time. Ao excluir a conta, o link deixa de funcionar.
        </p>
      </LegalSection>

      <LegalSection title="5. Cookies">
        <p>
          Usamos <strong>um único cookie essencial</strong>, de sessão, que mantém você conectado por até 7 dias. Ele é
          protegido (<em>httpOnly</em>), não serve para rastrear e não é compartilhado. Não usamos cookies de
          publicidade nem de análise de audiência (a estatística de visitas funciona sem cookies).
        </p>
      </LegalSection>

      <LegalSection title="6. Com quem os dados são compartilhados">
        <p>Só com serviços necessários para o site funcionar, cada um com sua própria política:</p>
        <List>
          <li>
            <strong>Hospedagem e banco de dados</strong>: servidor onde o site e o banco (MongoDB) rodam.
          </li>
          <li>
            <strong>Resend</strong>: envio do e-mail de redefinição de senha (recebe seu e-mail e o conteúdo da
            mensagem).
          </li>
          <li>
            <strong>Cloudflare Turnstile</strong>: verificação anti-robô no cadastro, login e “esqueci minha senha”
            (processa dados técnicos do navegador e o IP para detectar automação).
          </li>
          <li>
            <strong>VLibras (Governo Federal)</strong>: tradutor para Libras carregado na página; só recebe o texto que
            você pedir para traduzir.
          </li>
        </List>
        <p>
          Consultamos os dados abertos da Câmara dos Deputados e do Senado Federal para buscar parlamentares; nenhum dado
          seu é enviado a eles. Alguns desses serviços podem processar dados fora do Brasil, com as garantias previstas
          na LGPD.
        </p>
      </LegalSection>

      <LegalSection title="7. Por quanto tempo guardamos">
        <List>
          <li>Conta, time e datas: enquanto a conta existir.</li>
          <li>Pedidos de redefinição de senha: apagados automaticamente após expirar.</li>
          <li>
            Ao excluir a conta, apagamos na hora sua conta, seu time e seus pedidos de senha. As figuras que você
            sugeriu continuam no catálogo <strong>sem qualquer ligação com você</strong>, porque podem estar nos times de
            outras pessoas.
          </li>
        </List>
      </LegalSection>

      <LegalSection id="direitos" title="8. Seus direitos (LGPD, art. 18)">
        <p>Você pode, a qualquer momento:</p>
        <List>
          <li>
            <strong>Acessar e levar seus dados</strong>: em <Link href="/conta" className={a}>Minha conta</Link> →
            “Exportar meus dados”, você baixa um arquivo JSON com tudo o que guardamos.
          </li>
          <li>
            <strong>Corrigir</strong>: altere nome e senha em Minha conta e edite seu time quando quiser.
          </li>
          <li>
            <strong>Excluir</strong>: em Minha conta → “Excluir conta”, sem precisar pedir a ninguém.
          </li>
          <li>
            <strong>Tirar dúvidas, se opor a um tratamento ou revogar o aceite</strong>: fale com a gente por{" "}
            <ContactLink />. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
          </li>
        </List>
      </LegalSection>

      <LegalSection title="9. Segurança">
        <p>
          Senhas com <em>hash</em> bcrypt, conexão HTTPS, cookie de sessão protegido, limite de tentativas e
          verificação anti-robô. Nenhum sistema é 100% seguro; se acontecer um incidente que possa trazer risco a você,
          avisaremos você e a ANPD, como manda a lei.
        </p>
      </LegalSection>

      <LegalSection title="10. Crianças e adolescentes">
        <p>
          O site não é direcionado a menores de 13 anos. Adolescentes devem usar com o conhecimento dos responsáveis.
        </p>
      </LegalSection>

      <LegalSection title="11. Mudanças nesta política">
        <p>
          Se mudarmos algo importante, atualizamos a data no topo e pedimos um novo aceite em Minha conta. Veja também os{" "}
          <Link href="/termos" className={a}>
            Termos de uso
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
