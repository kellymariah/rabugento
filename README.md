# Rabugento

App de limite de tempo de tela: você pede quanto tempo quer ficar na tela, ele vibra no 1º e 2º avisos e faz **escândalo** com som alto no 3º aviso.

## Como executar localmente

```bash
npm install
npm run dev
```

Build de produção e checagem de tipos:

```bash
npm run typecheck
npm run build
```

## Subir na Hostinger (build portátil)

Gere o pacote portátil (funciona na raiz do domínio ou em subpasta, já incluindo `.htaccess` e `privacidade.html`):

```bash
npm run build:hostinger
```

Envie o conteúdo da pasta `dist/` para `public_html/` (ou uma subpasta como `public_html/rabugento/`) no **Gerenciador de Arquivos** da Hostinger.

## Deploy no GitHub Pages

O workflow `.github/workflows/deploy-pages.yml` publica automaticamente a cada push na branch `main` em `https://kellymariah.github.io/rabugento/`.

## Instalar no celular Android (APK pronto via GitHub Actions)

A cada push na `main` (ou rodando manualmente em **Actions → Build Android (APK e AAB)**), o GitHub gera o artefato **`rabugento-debug-apk`** (`app-debug.apk`). Baixe no celular Android e toque para instalar (habilitando "Instalar apps desconhecidos" se solicitado).

## Empacotar Android para a Play Store (Capacitor)

O projeto nativo Android está em `android/` com `@capacitor/haptics`, `@capacitor/local-notifications`, o plugin nativo `AppBlocker` (`applicationId: com.kellymariah.rabugento`), ícones do Rabugento (`public/icon-512.png` para a ficha da loja) e página de política de privacidade (`public/privacidade.html`).

### Fechar outros apps automaticamente (Instagram, TikTok, etc.)

No app Android, o usuário escolhe na tela inicial quais apps deseja vigiar e define em **Ajustes** se a expulsão acontece no **1º aviso** (ao acabar o tempo) ou no **3º aviso** (escândalo).

Para funcionar em segundo plano, conceda duas permissões uma única vez em **Ajustes → Fechar outros apps (Android)**:
1. **Acesso de Uso (`PACKAGE_USAGE_STATS`)**: permite detectar quando um dos apps escolhidos está em primeiro plano.
2. **Exibir sobre outros apps (`SYSTEM_ALERT_WINDOW`)**: permite mandar para a tela inicial e trazer o Rabugento por cima com o aviso/escândalo.

Na Play Store, declare o serviço em primeiro plano `specialUse` (`screen_time_limit_guard`) como monitoramento de limite de tempo de tela iniciado explicitamente pelo usuário.

1. Sincronize a build web com o projeto Android:
   ```bash
   npm run cap:sync
   ```
2. Para abrir no Android Studio e testar no celular/emulador:
   ```bash
   npm run cap:open:android
   ```
3. Para gerar o pacote `.aab` assinado para a Play Store:
   - Crie uma chave `.jks` e salve as credenciais em `android/keystore.properties` (arquivo ignorado pelo Git):
     ```properties
     storeFile=rabugento-release.jks
     storePassword=SUA_SENHA
     keyAlias=rabugento
     keyPassword=SUA_SENHA
     ```
   - Gere o bundle de produção:
     ```bash
     npm run android:bundle
     ```
   - O arquivo final ficará em `android/app/build/outputs/bundle/release/app-release.aab`.
