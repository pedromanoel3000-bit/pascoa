package br.com.nossolar.luzes;

import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import org.json.JSONArray;
import org.json.JSONObject;

/** As linhas do widget, uma por luz. */
public class Lista extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent i) {
        return new Linhas(getApplicationContext());
    }

    static final class Linhas implements RemoteViewsFactory {
        private final Context c;
        private JSONArray luzes = new JSONArray();

        Linhas(Context c) {
            this.c = c;
        }

        @Override
        public void onCreate() {}

        @Override
        public void onDataSetChanged() {
            luzes = Casa.luzes(c);
        }

        @Override
        public void onDestroy() {}

        @Override
        public int getCount() {
            return luzes.length();
        }

        @Override
        public RemoteViews getViewAt(int n) {
            JSONObject l = luzes.optJSONObject(n);
            if (l == null) return null;
            String id = l.optString("id");
            boolean online = l.optBoolean("online");
            Boolean pedido = online ? Casa.pedido(c, id) : null;
            boolean acesa = pedido != null ? pedido : l.optBoolean("acesa");
            RemoteViews v = new RemoteViews(c.getPackageName(), !online ? R.layout.luz_fora : acesa ? R.layout.luz_acesa : R.layout.luz_apagada);
            v.setTextViewText(R.id.nome, l.optString("nome"));
            String estado = c.getString(!online ? R.string.sem_conexao : acesa ? R.string.acesa : R.string.apagada);
            if (pedido != null && acesa != l.optBoolean("acesa")) estado = acesa ? "Acendendo…" : "Apagando…";
            v.setTextViewText(R.id.estado, estado);
            v.setOnClickFillInIntent(R.id.linha, online ? new Intent().putExtra(Widget.LUZ, id).putExtra(Widget.ACESA, !acesa) : new Intent());
            return v;
        }

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 3;
        }

        @Override
        public long getItemId(int n) {
            JSONObject l = luzes.optJSONObject(n);
            return l == null ? n : l.optString("id").hashCode();
        }

        @Override
        public boolean hasStableIds() {
            return true;
        }
    }
}
