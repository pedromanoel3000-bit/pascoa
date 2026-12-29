package br.com.nossolar.luzes;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.os.PersistableBundle;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Fala com o Nosso Lar. É um trabalho do sistema porque o servidor pode levar um minuto para acordar. */
public class Pedido extends JobService {
    // Um de cada vez: assim uma resposta antiga nunca apaga uma mais nova.
    private static final ExecutorService FILA = Executors.newSingleThreadExecutor();

    static void olhar(Context c, boolean agora) {
        marcar(c, 1, new PersistableBundle(), agora);
    }

    static void mudar(Context c, String luz, boolean acesa) {
        PersistableBundle b = new PersistableBundle();
        b.putString(Widget.LUZ, luz);
        b.putInt(Widget.ACESA, acesa ? 1 : 0);
        b.putLong("ate", System.currentTimeMillis() + Casa.VALE_TOQUE);
        marcar(c, 2 + (luz.hashCode() & 0xffffff), b, true);
    }

    private static void marcar(Context c, int id, PersistableBundle b, boolean agora) {
        JobScheduler s = c.getSystemService(JobScheduler.class);
        ComponentName aqui = new ComponentName(c, Pedido.class);
        if (agora && Build.VERSION.SDK_INT >= 31) {
            JobInfo j = new JobInfo.Builder(id, aqui).setExtras(b).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setExpedited(true).build();
            if (s.schedule(j) == JobScheduler.RESULT_SUCCESS) return;
        }
        JobInfo.Builder j = new JobInfo.Builder(id, aqui).setExtras(b).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
        if (agora) j.setOverrideDeadline(0);
        s.schedule(j.build());
    }

    @Override
    public boolean onStartJob(final JobParameters p) {
        FILA.execute(new Runnable() {
            @Override
            public void run() {
                fazer(Pedido.this, p.getExtras());
                jobFinished(p, false);
            }
        });
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return false;
    }

    static void fazer(Context c, PersistableBundle b) {
        String luz = b.getString(Widget.LUZ);
        String link = Casa.link(c);
        try {
            if (link == null) return;
            // Um toque antigo não pode mexer nas luzes muito depois (celular que ficou sem internet).
            if (luz != null && System.currentTimeMillis() > b.getLong("ate")) throw new IOException("tarde");
            JSONObject corpo = null;
            if (luz != null) corpo = new JSONObject().put("luzes", Casa.TODAS.equals(luz) ? luz : new JSONArray().put(luz)).put("acesa", b.getInt(Widget.ACESA) == 1);
            JSONObject r = falar(link + "/painel", corpo);
            if (!link.equals(Casa.link(c))) return; // ligado a outro link enquanto esperava
            String erro = r.optString("erro", null);
            int falhas = r.optInt("falhas");
            // Sem acesso, some a lista: os botões não fariam mais nada.
            if (r.optBoolean("sem_acesso")) Casa.guardar(c, new JSONArray(), erro);
            else if (erro != null) Casa.avisar(c, erro);
            else Casa.guardar(c, r.getJSONArray("luzes"), falhas == 0 ? null : falhas == 1 ? "1 luz não respondeu" : falhas + " luzes não responderam");
        } catch (IOException | JSONException e) {
            Casa.avisar(c, "Não deu certo. Tente de novo.");
        } finally {
            if (luz != null) Casa.terminar(c, luz);
            Widget.desenhar(c);
        }
    }

    private static JSONObject falar(String url, JSONObject corpo) throws IOException, JSONException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        try {
            h.setConnectTimeout(20_000);
            h.setReadTimeout(90_000);
            h.setUseCaches(false);
            h.setInstanceFollowRedirects(false);
            h.setRequestProperty("Accept", "application/json");
            if (corpo != null) {
                h.setRequestMethod("POST");
                h.setRequestProperty("Content-Type", "application/json");
                h.setDoOutput(true);
                h.getOutputStream().write(corpo.toString().getBytes("UTF-8"));
            }
            InputStream s = h.getResponseCode() < 400 ? h.getInputStream() : h.getErrorStream();
            if (s == null) throw new IOException("vazio");
            ByteArrayOutputStream t = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; (n = s.read(b)) > 0 && t.size() < 200_000; ) t.write(b, 0, n);
            return new JSONObject(t.toString("UTF-8"));
        } finally {
            h.disconnect();
        }
    }
}
