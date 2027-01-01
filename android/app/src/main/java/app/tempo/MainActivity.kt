package app.tempo

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

// Tela principal: uma linha por categoria, com botão de iniciar/parar e o total de hoje.
class MainActivity : Activity() {

    private class Linha(val cat: String, val total: TextView, val botao: Button)

    private val linhas = mutableListOf<Linha>()
    private lateinit var resumo7: TextView
    private val handler = Handler(Looper.getMainLooper())
    private val atualizador = object : Runnable {
        override fun run() {
            atualizarTela()
            handler.postDelayed(this, 1000)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(montarTela())
    }

    override fun onResume() {
        super.onResume()
        handler.post(atualizador)
    }

    override fun onPause() {
        super.onPause()
        handler.removeCallbacks(atualizador)
    }

    private fun montarTela(): View {
        val raiz = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(32, 48, 32, 32)
            setBackgroundColor(Color.parseColor("#F7F6F3"))
        }

        raiz.addView(texto("Tempo", 24f, true))

        val botoes = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 16, 0, 16)
        }
        botoes.addView(Button(this).apply {
            text = "Falar"
            setOnClickListener { startActivity(Intent(this@MainActivity, VoiceActivity::class.java)) }
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        botoes.addView(Button(this).apply {
            text = "Parar tudo"
            setOnClickListener { Store.pararTodos(this@MainActivity); atualizarTela() }
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        raiz.addView(botoes)

        for (cat in Store.categorias(this)) {
            val linha = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, 12, 0, 12)
            }
            val nome = texto(cat, 16f, true)
            val total = texto("", 14f, false)
            val botao = Button(this)
            botao.setOnClickListener {
                Store.alternar(this@MainActivity, cat)
                atualizarTela()
            }
            linha.addView(nome, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
            linha.addView(total)
            linha.addView(botao)
            raiz.addView(linha)
            linhas.add(Linha(cat, total, botao))
        }

        resumo7 = texto("", 14f, false)
        raiz.addView(texto("Últimos 7 dias", 18f, true).apply { setPadding(0, 32, 0, 8) })
        raiz.addView(resumo7)

        return ScrollView(this).apply { addView(raiz) }
    }

    private fun atualizarTela() {
        for (l in linhas) {
            val rodando = Store.estaRodando(this, l.cat)
            l.botao.text = if (rodando) "Parar" else "Iniciar"
            val hoje = Store.tempoNaJanela(this, l.cat, Store.inicioDia(0), System.currentTimeMillis())
            l.total.text = "Hoje: " + formatar(hoje)
        }
        val agora = System.currentTimeMillis()
        val partes = (6 downTo 0).map { i ->
            val de = Store.inicioDia(i)
            val ate = if (i == 0) agora else Store.inicioDia(i - 1)
            val soma = Store.categorias(this).sumOf { Store.tempoNaJanela(this, it, de, ate) }
            formatar(soma)
        }
        resumo7.text = (6 downTo 0).zip(partes).joinToString("\n") { (i, t) ->
            "Há $i dia(s): $t"
        }
    }

    private fun texto(t: String, tamanho: Float, negrito: Boolean): TextView =
        TextView(this).apply {
            text = t
            textSize = tamanho
            setTextColor(Color.parseColor("#22201C"))
            if (negrito) setTypeface(typeface, android.graphics.Typeface.BOLD)
        }

    private fun formatar(ms: Long): String {
        val minutos = ms / 60000
        val h = minutos / 60
        val m = minutos % 60
        return if (h == 0L) "$m min" else "${h}h" + (if (m > 0) " %02dmin".format(m) else "")
    }
}
