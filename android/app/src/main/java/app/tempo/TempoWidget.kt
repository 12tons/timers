package app.tempo

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

// Widget da tela inicial: mostra o que está rodando, e tem botões para falar e parar tudo.
class TempoWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        for (id in ids) atualizarUm(context, manager, id)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACAO_PARAR) {
            Store.pararTodos(context)
        }
    }

    companion object {
        const val ACAO_PARAR = "app.tempo.PARAR"

        fun atualizarTodos(ctx: Context) {
            val manager = AppWidgetManager.getInstance(ctx)
            val ids = manager.getAppWidgetIds(ComponentName(ctx, TempoWidget::class.java))
            for (id in ids) atualizarUm(ctx, manager, id)
        }

        private fun atualizarUm(ctx: Context, manager: AppWidgetManager, id: Int) {
            val views = RemoteViews(ctx.packageName, R.layout.widget)
            val rodando = Store.rodando(ctx)
            views.setTextViewText(
                R.id.txtStatus,
                if (rodando.isEmpty()) "Nada rodando" else "Rodando: " + rodando.joinToString(", ")
            )

            val falar = Intent(ctx, VoiceActivity::class.java)
            views.setOnClickPendingIntent(
                R.id.btnFalar,
                PendingIntent.getActivity(
                    ctx, 0, falar,
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
                )
            )

            val parar = Intent(ctx, TempoWidget::class.java).setAction(ACAO_PARAR)
            views.setOnClickPendingIntent(
                R.id.btnParar,
                PendingIntent.getBroadcast(
                    ctx, 1, parar,
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
                )
            )

            manager.updateAppWidget(id, views)
        }
    }
}
