#!/bin/sh
# Monta e assina o app do widget das luzes, e o põe em public/nosso-lar-luzes.apk.
# Precisa (Ubuntu): apt install default-jdk aapt apksigner zipalign dalvik-exchange
# ANDROID_JAR: o jar da plataforma Android 14 (android.jar do SDK ou org.robolectric:android-all:14-robolectric-10818077).
# CHAVE e SENHA_CHAVE: o arquivo da assinatura (PKCS12, nome "luzes") e a senha. Ficam fora do repositório; com
# outra chave o celular só aceita a versão nova depois de desinstalar a antiga.
# SAIDA (opcional): onde deixar as peças da montagem.
set -eu
cd "$(dirname "$0")"
: "${ANDROID_JAR:?}" "${CHAVE:?}" "${SENHA_CHAVE:?}"
T=${SAIDA:-$(mktemp -d)}
mkdir -p "$T/classes" "$T/gen"
aapt2 compile --dir res -o "$T/res.zip"
aapt2 link -I "$ANDROID_JAR" --manifest AndroidManifest.xml --java "$T/gen" -o "$T/base.apk" "$T/res.zip"
javac -nowarn --release 8 -Xlint:-options -cp "$ANDROID_JAR" -d "$T/classes" $(find src "$T/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$T/classes.dex" "$T/classes"
(cd "$T" && zip -q -X base.apk classes.dex)
zipalign -f 4 "$T/base.apk" "$T/alinhado.apk"
apksigner sign --ks "$CHAVE" --ks-key-alias luzes --ks-pass env:SENHA_CHAVE --out ../public/nosso-lar-luzes.apk "$T/alinhado.apk"
rm -f ../public/nosso-lar-luzes.apk.idsig
apksigner verify --print-certs ../public/nosso-lar-luzes.apk | head -2
