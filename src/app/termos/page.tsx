import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME } from "@/lib/brand";
import { ContactLink, LegalPage, LegalSection, List } from "@/components/LegalPage";

export const metadata: Metadata = pageMetadata({
  title: "Termos de uso",
  description: `Regras para usar o ${SITE_NAME}: conta, conteúdo sugerido, links públicos e responsabilidades.`,
  path: "/termos",
});

const a = "font-medium text-emerald-700 underline hover:no-underline";

export default function TermsPage() {
  return (
    <LegalPage
      title="Termos de uso"
      intro={
        <p>
          Ao criar uma conta no {SITE_NAME}, você concorda com estes termos e com a{" "}
          <Link href="/privacidade" className={a}>
            Política de privacidade
          </Link>
          . Eles são curtos; leia com calma.
        </p>
      }
    >
      <LegalSection title="1. O que é o site">
        <p>
          Um projeto <strong>lúdico, gratuito e não oficial</strong> para montar o seu “time” de ministros e comparar com
          as escolhas de outras pessoas. Não tem vínculo com o Governo Federal, partidos ou pessoas citadas, não é
          pesquisa eleitoral nem enquete com valor estatístico, e não representa a opinião de quem mantém o site.
        </p>
      </LegalSection>

      <LegalSection title="2. Sua conta">
        <List>
          <li>Use um e-mail válido e seu. Uma conta por pessoa.</li>
          <li>Guarde sua senha; você responde pelo que for feito com a sua conta.</li>
          <li>Você pode excluir sua conta quando quiser, em Minha conta.</li>
        </List>
      </LegalSection>

      <LegalSection title="3. Uso permitido">
        <p>Não é permitido:</p>
        <List>
          <li>sugerir nomes, fotos ou dados falsos, ofensivos, discriminatórios ou de pessoas que não sejam figuras públicas;</li>
          <li>usar robôs, criar contas em massa ou tentar manipular o ranking;</li>
          <li>tentar invadir, sobrecarregar ou burlar a segurança do site;</li>
          <li>usar o site para qualquer fim ilegal.</li>
        </List>
      </LegalSection>

      <LegalSection title="4. Figuras políticas e conteúdo sugerido">
        <List>
          <li>
            O catálogo reúne figuras públicas com dados públicos (nome, partido, estado e foto), parte deles vinda dos
            dados abertos da Câmara dos Deputados e do Senado Federal.
          </li>
          <li>
            Ao sugerir um nome, você confirma que as informações são verdadeiras e públicas. A sugestão passa a fazer
            parte do catálogo e pode ser usada por outras pessoas.
          </li>
          <li>
            A administração pode editar ou remover qualquer figura ou conteúdo que desrespeite estes termos, sem aviso
            prévio.
          </li>
        </List>
      </LegalSection>

      <LegalSection title="5. Link público do seu time">
        <p>
          Seu time ganha um link de compartilhamento. Quem tiver o link vê a escalação (sem seu e-mail ou nome). Só
          compartilhe se quiser.
        </p>
      </LegalSection>

      <LegalSection title="6. Suspensão de contas">
        <p>
          Contas que desrespeitem estes termos podem ser bloqueadas ou excluídas pela administração.
        </p>
      </LegalSection>

      <LegalSection title="7. Responsabilidades">
        <p>
          O site é oferecido “como está”, sem garantia de funcionamento contínuo. Podemos mudar, pausar ou encerrar o
          serviço. Dados de terceiros (como Câmara e Senado) podem ficar desatualizados. Na medida permitida pela lei,
          não respondemos por danos indiretos do uso do site.
        </p>
      </LegalSection>

      <LegalSection title="8. Mudanças nos termos">
        <p>
          Se mudarmos algo importante, atualizamos a data no topo e pedimos um novo aceite em Minha conta. Continuar
          usando o site depois disso significa concordar com a nova versão.
        </p>
      </LegalSection>

      <LegalSection title="9. Lei e contato">
        <p>
          Estes termos seguem as leis brasileiras, incluindo o Código de Defesa do Consumidor e a LGPD. Dúvidas? Fale com
          a gente por <ContactLink />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
