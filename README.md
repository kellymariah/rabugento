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

## Deploy no GitHub Pages

O workflow `.github/workflows/deploy-pages.yml` publica automaticamente a cada push na branch `main`.

Para ativar na primeira vez no repositório GitHub:
1. Acesse **Settings → Pages**.
2. Em **Build and deployment → Source**, selecione **GitHub Actions**.

## Empacotar Android para a Play Store (Capacitor)

O projeto nativo Android já está criado em `android/` com `@capacitor/haptics` e `@capacitor/local-notifications` (`applicationId: com.kellymariah.rabugento`).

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
