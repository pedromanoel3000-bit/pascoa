package br.com.nossolar.luzes;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.TextView;

/** A única tela: recebe o link do Nosso Lar e põe o widget na tela principal. */
public class Ligar extends Activity implements View.OnClickListener {
    private String novo;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.ligar);
        findViewById(R.id.fazer).setOnClickListener(this);
        ler(getIntent());
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        ler(i);
    }

    @Override
    protected void onResume() {
        super.onResume();
        mostrar();
    }

    private void ler(Intent i) {
        Uri u = i.getData();
        String link = u != null && "ligar".equals(u.getHost()) ? u.getQueryParameter("u") : null;
        novo = Casa.serve(link) && !link.equals(Casa.link(this)) ? link : null;
    }

    private boolean naTela() {
        return Widget.ids(this).length > 0;
    }

    private void mostrar() {
        boolean ligado = novo != null || Casa.link(this) != null;
        // Só grava depois do toque: um link de outro lugar não troca a casa sozinho.
        texto(R.id.titulo, novo != null ? "Ligar o widget das luzes" : !ligado ? "Falta ligar ao Nosso Lar" : naTela() ? "Tudo pronto" : "Ponha o widget na tela");
        texto(R.id.explica, novo != null ? "Ele vai mexer nas luzes do Nosso Lar em " + Uri.parse(novo).getHost() + "."
            : !ligado ? "No Nosso Lar, abra Mais, Luzes e Luzes na tela do celular. Depois toque em Ligar o widget."
            : naTela() ? "O widget das luzes já está na sua tela principal. Para mudar o tamanho, segure o dedo nele."
            : "Toque no botão abaixo e confirme. Se nada acontecer, segure o dedo num espaço vazio da tela principal, abra os widgets e procure Luzes do Nosso Lar.");
        texto(R.id.fazer, novo != null && naTela() ? "Ligar" : "Colocar na tela principal");
        findViewById(R.id.fazer).setVisibility(novo != null || (ligado && !naTela()) ? View.VISIBLE : View.GONE);
    }

    private void texto(int id, String t) {
        ((TextView) findViewById(id)).setText(t);
    }

    @Override
    public void onClick(View v) {
        if (novo != null) {
            Casa.ligar(this, novo);
            novo = null;
            Pedido.olhar(this, true);
            Widget.desenhar(this);
        }
        AppWidgetManager m = AppWidgetManager.getInstance(this);
        if (!naTela() && m.isRequestPinAppWidgetSupported()) m.requestPinAppWidget(new ComponentName(this, Widget.class), null, null);
        mostrar();
    }
}
