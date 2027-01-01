package app.tempo

import android.content.ComponentName
import android.content.Context
import android.service.quicksettings.TileService
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.UUID

// Dados do app, guardados no aparelho (SharedPreferences).
object Store {
    private const val PREFS = "tempo"

    private val PADRAO = listOf(
        "Exercício físico", "Cuidados com a casa", "Instrumento", "Sono",
        "Higiene pessoal", "Alimentação", "Concurso", "12tons", "Contingências e descanso"
    )

    class Sessao(val id: String, val cat: String, val ini: Long, val fim: Long)

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun categorias(ctx: Context): List<String> {
        val s = prefs(ctx).getString("cats", null) ?: return PADRAO
        val arr = JSONArray(s)
        return List(arr.length()) { arr.getString(it) }
    }

    private fun rodandoJson(ctx: Context): JSONObject =
        JSONObject(prefs(ctx).getString("run", "{}") ?: "{}")

    private fun salvarRodando(ctx: Context, o: JSONObject) {
        prefs(ctx).edit().putString("run", o.toString()).apply()
    }

    fun estaRodando(ctx: Context, cat: String): Boolean = rodandoJson(ctx).has(cat)

    fun rodando(ctx: Context): List<String> {
        val o = rodandoJson(ctx)
        return o.keys().asSequence().toList()
    }

    // Liga ou desliga o timer da categoria. Devolve true se acabou de começar.
    fun alternar(ctx: Context, cat: String): Boolean {
        val o = rodandoJson(ctx)
        val agora = System.currentTimeMillis()
        return if (o.has(cat)) {
            val ini = o.getLong(cat)
            o.remove(cat)
            salvarRodando(ctx, o)
            adicionarSessao(ctx, Sessao(novoId(), cat, ini, agora))
            atualizar(ctx)
            false
        } else {
            o.put(cat, agora)
            salvarRodando(ctx, o)
            atualizar(ctx)
            true
        }
    }

    fun pararTodos(ctx: Context) {
        val o = rodandoJson(ctx)
        val agora = System.currentTimeMillis()
        for (k in o.keys().asSequence().toList()) {
            adicionarSessao(ctx, Sessao(novoId(), k, o.getLong(k), agora))
        }
        salvarRodando(ctx, JSONObject())
        atualizar(ctx)
    }

    private fun adicionarSessao(ctx: Context, s: Sessao) {
        val arr = JSONArray(prefs(ctx).getString("sess", "[]") ?: "[]")
        arr.put(
            JSONObject()
                .put("id", s.id)
                .put("c", s.cat)
                .put("s", s.ini)
                .put("e", s.fim)
        )
        prefs(ctx).edit().putString("sess", arr.toString()).apply()
    }

    fun sessoes(ctx: Context): List<Sessao> {
        val arr = JSONArray(prefs(ctx).getString("sess", "[]") ?: "[]")
        return List(arr.length()) {
            val o = arr.getJSONObject(it)
            Sessao(o.getString("id"), o.getString("c"), o.getLong("s"), o.getLong("e"))
        }
    }

    // Tempo (em ms) de uma categoria dentro de uma janela, contando o timer rodando.
    fun tempoNaJanela(ctx: Context, cat: String, de: Long, ate: Long): Long {
        var total = 0L
        for (s in sessoes(ctx)) {
            if (s.cat == cat) total += sobreposicao(s.ini, s.fim, de, ate)
        }
        val o = rodandoJson(ctx)
        if (o.has(cat)) total += sobreposicao(o.getLong(cat), System.currentTimeMillis(), de, ate)
        return total
    }

    // Início do dia, "i" dias atrás (0 = hoje).
    fun inicioDia(i: Int): Long {
        val c = Calendar.getInstance()
        c.add(Calendar.DAY_OF_YEAR, -i)
        c.set(Calendar.HOUR_OF_DAY, 0)
        c.set(Calendar.MINUTE, 0)
        c.set(Calendar.SECOND, 0)
        c.set(Calendar.MILLISECOND, 0)
        return c.timeInMillis
    }

    private fun sobreposicao(s: Long, e: Long, de: Long, ate: Long): Long =
        maxOf(0L, minOf(e, ate) - maxOf(s, de))

    private fun novoId(): String = UUID.randomUUID().toString()

    // Atualiza a tela inicial (widget) e o botão do painel, quando algo muda.
    private fun atualizar(ctx: Context) {
        TempoWidget.atualizarTodos(ctx)
        TileService.requestListeningState(
            ctx, ComponentName(ctx, TempoTileService::class.java)
        )
    }
}
