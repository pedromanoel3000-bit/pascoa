package br.com.nossolar.luzes;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.os.Build;
import android.text.format.DateFormat;
import android.view.View;
import android.widget.RemoteViews;
import java.util.Date;
import org.json.JSONArray;
import org.json.JSONObject;

/** O widget da tela principal: "Apagar tudo" e a lista das luzes. */
public class Widget extends AppWidgetProvider {
    static final String TOCAR = "br.com.nossolar.luzes.TOCAR";
    static final String OLHAR = "br.com.nossolar.luzes.OLHAR";
    static final String LUZ = "luz";
    static final String ACESA = "acesa";

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        desenhar(c);
        if (Casa.link(c) != null) Pedido.olhar(c, false);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        String acao = i.getAction();
        if (!TOCAR.equals(acao) && !OLHAR.equals(acao)) {
            super.onReceive(c, i);
            return;
        }
        if (Casa.link(c) == null) return;
        String luz = i.getStringExtra(LUZ);
        if (TOCAR.equals(acao) && (luz == null || Casa.pedido(c, luz) != null)) return;
        if (c.getSystemService(ConnectivityManager.class).getActiveNetwork() == null) {
            Casa.avisar(c, "Sem internet");
        } else if (OLHAR.equals(acao)) {
            Casa.avisar(c, "Atualizando…");
            Pedido.olhar(c, true);
        } else {
            boolean acesa = i.getBooleanExtra(ACESA, false);
            Casa.comecar(c, luz, acesa);
            Pedido.mudar(c, luz, acesa);
        }
        desenhar(c);
    }

    static int[] ids(Context c) {
        return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, Widget.class));
    }

    static void desenhar(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = ids(c);
        if (ids.length == 0) return;
        m.updateAppWidget(ids, tela(c));
        m.notifyAppWidgetViewDataChanged(ids, R.id.lista);
    }

    static RemoteViews tela(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        JSONArray luzes = Casa.luzes(c);
        boolean ligado = Casa.link(c) != null;
        v.setTextViewText(R.id.resumo, luzes.length() > 0 ? resumo(c, luzes) : "");
        v.setTextViewText(R.id.vazio, !ligado ? "Abra o Nosso Lar e ligue o widget na tela Luzes" : Casa.aviso(c) != null ? Casa.aviso(c) : Casa.quando(c) == 0 ? "Buscando as luzes…" : "Nenhuma luz escolhida");
        v.setViewVisibility(R.id.vazio, luzes.length() == 0 ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.lista, luzes.length() == 0 ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.apagar_tudo, luzes.length() == 0 ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.apagar_tudo, Casa.pedido(c, Casa.TODAS) != null ? "Apagando…" : c.getString(R.string.apagar_tudo));

        v.setOnClickPendingIntent(R.id.atualizar, toque(c, 1, new Intent(c, Widget.class).setAction(OLHAR), PendingIntent.FLAG_IMMUTABLE));
        v.setOnClickPendingIntent(R.id.apagar_tudo, toque(c, 2, new Intent(c, Widget.class).setAction(TOCAR).putExtra(LUZ, Casa.TODAS).putExtra(ACESA, false), PendingIntent.FLAG_IMMUTABLE));
        v.setRemoteAdapter(R.id.lista, new Intent(c, Lista.class));
        // Cada linha completa este modelo com a sua luz; por isso ele precisa ser mutável.
        v.setPendingIntentTemplate(R.id.lista, toque(c, 3, new Intent(c, Widget.class).setAction(TOCAR), Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
        return v;
    }

    private static PendingIntent toque(Context c, int n, Intent i, int marca) {
        return PendingIntent.getBroadcast(c, n, i.addFlags(Intent.FLAG_RECEIVER_FOREGROUND), marca | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static String resumo(Context c, JSONArray luzes) {
        String aviso = Casa.aviso(c);
        if (aviso != null) return aviso;
        if (Casa.quando(c) == 0) return "";
        int n = 0;
        for (int i = 0; i < luzes.length(); i++) {
            JSONObject l = luzes.optJSONObject(i);
            if (l.optBoolean("online") && l.optBoolean("acesa")) n++;
        }
        String hora = DateFormat.getTimeFormat(c).format(new Date(Casa.quando(c)));
        return (n == 0 ? "Apagadas" : n == 1 ? "1 acesa" : n + " acesas") + " às " + hora;
    }
}
