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

### Fechar outros apps, bloquear sites no navegador, silenciar notificações e Modo Pais

No app Android, o usuário pode selecionar **quantos apps quiser** (Instagram, TikTok, YouTube, X, Facebook, WhatsApp, Kwai, Threads, Discord, Telegram, Roblox, Free Fire, etc.), usar o **Bloqueio Imediato (Modo Foco)** e ativar o **Modo Pais (PIN)** para travar os ajustes e impedir o encerramento antecipado sem a senha.

Para ativar todas as proteções em segundo plano, conceda as permissões em **Ajustes → Fechar outros apps (Android)**:
1. **Acesso de Uso (`PACKAGE_USAGE_STATS`)**: detecta quando um dos apps escolhidos está em primeiro plano.
2. **Exibir sobre outros apps (`SYSTEM_ALERT_WINDOW`)**: manda para a tela inicial e traz o Rabugento por cima com o aviso/escândalo.
3. **VPN Local (`VpnService`)**: filtra consultas DNS localmente no aparelho (sem servidor externo) para bloquear sites das redes sociais escolhidas em qualquer navegador.
4. **Acesso a Notificações (`NotificationListenerService`)**: silencia automaticamente notificações dos apps bloqueados durante a sessão.

Na Play Store, declare o serviço em primeiro plano `specialUse` (`screen_time_limit_guard`) e o uso local de `VpnService` como funcionalidade principal de controle de tempo de tela / bem-estar digital iniciada explicitamente pelo usuário.

1. Sincronize a build web com o projeto Android:
   ```bash
   npm run cap:sync
   ```
2. Para abrir no Android Studio e testar no celular/emulador:
   ```bash
   npm run cap:open:android
   ```
3. Para gerar o pacote `.aab` assinado para a **Google Play Store** (sem precisar instalar Android Studio):
   - Gere sua chave de upload uma única vez (guarde o arquivo `.jks` e a senha em local seguro — a Google exige a mesma chave em todas as atualizações):
     ```bash
     keytool -genkey -v -keystore rabugento-release.jks -alias rabugento -keyalg RSA -keysize 2048 -validity 10000
     ```
   - Converta a chave para Base64:
     - Linux/macOS: `base64 -w 0 rabugento-release.jks` (ou `base64 -i rabugento-release.jks | tr -d '\n'`)
     - Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("rabugento-release.jks"))`
   - No GitHub, vá em **Settings → Secrets and variables → Actions → New repository secret** e cadastre os 4 secrets:
     - `ANDROID_KEYSTORE_BASE64` (conteúdo Base64 do `.jks`)
     - `ANDROID_KEYSTORE_PASSWORD` (senha do keystore)
     - `ANDROID_KEY_ALIAS` (`rabugento`)
     - `ANDROID_KEY_PASSWORD` (senha da chave)
   - Rode **Actions → Build Android (APK e AAB) → Run workflow** e baixe o artefato **`rabugento-release-aab`** (`app-release.aab`) para enviar no Google Play Console.
   - *(Opcional, localmente)*: salve `rabugento-release.jks` e `keystore.properties` dentro de `android/` e rode `npm run android:bundle` (`android/app/build/outputs/bundle/release/app-release.aab`).
