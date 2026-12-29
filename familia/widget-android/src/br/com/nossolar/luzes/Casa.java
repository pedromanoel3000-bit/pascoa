package br.com.nossolar.luzes;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** O que o widget guarda neste celular: o link secreto, a última resposta e os toques em andamento. */
final class Casa {
    static final String TODAS = "todas";
    static final long VALE_TOQUE = 120_000;
    private static final Pattern LINK = Pattern.compile("https://[a-z0-9.-]+(:\\d+)?/api/luz/[A-Za-z0-9_-]{32}");

    private Casa() {}

    private static SharedPreferences dados(Context c) {
        return c.getSharedPreferences("casa", Context.MODE_PRIVATE);
    }

    static boolean serve(String link) {
        return link != null && LINK.matcher(link).matches();
    }

    static String link(Context c) {
        return dados(c).getString("link", null);
    }

    static void ligar(Context c, String link) {
        dados(c).edit().clear().putString("link", link).commit();
    }

    static JSONArray luzes(Context c) {
        try {
            return new JSONArray(dados(c).getString("luzes", "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    static long quando(Context c) {
        return dados(c).getLong("quando", 0);
    }

    static String aviso(Context c) {
        return dados(c).getString("aviso", null);
    }

    static synchronized void avisar(Context c, String aviso) {
        dados(c).edit().putString("aviso", aviso).commit();
    }

    static synchronized void guardar(Context c, JSONArray luzes, String aviso) {
        dados(c).edit().putString("luzes", luzes.toString()).putLong("quando", System.currentTimeMillis()).putString("aviso", aviso).commit();
    }

    /** Os toques que ainda esperam resposta: {luz: [acesa, hora]}. Os esquecidos (celular desligado no meio) somem sozinhos. */
    private static JSONObject indo(Context c) {
        try {
            return new JSONObject(dados(c).getString("indo", "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    /** O estado pedido para a luz, ou null se não há toque em andamento. */
    static Boolean pedido(Context c, String luz) {
        JSONObject indo = indo(c);
        for (String nome : new String[] {luz, TODAS}) {
            JSONArray p = indo.optJSONArray(nome);
            if (p != null && Math.abs(System.currentTimeMillis() - p.optLong(1)) < VALE_TOQUE) return p.optBoolean(0);
        }
        return null;
    }

    static synchronized void comecar(Context c, String luz, boolean acesa) {
        try {
            JSONObject indo = indo(c);
            indo.put(luz, new JSONArray().put(acesa).put(System.currentTimeMillis()));
            dados(c).edit().putString("indo", indo.toString()).putString("aviso", null).commit();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    static synchronized void terminar(Context c, String luz) {
        JSONObject indo = indo(c);
        indo.remove(luz);
        dados(c).edit().putString("indo", indo.toString()).commit();
    }
}
