package app.tempo

import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

// Botão no painel de atalhos (o de cima, ao lado do modo avião).
// Toca para iniciar ou parar a categoria padrão.
class TempoTileService : TileService() {

    override fun onStartListening() {
        atualizarTile()
    }

    override fun onClick() {
        Store.alternar(this, CATEGORIA)
        atualizarTile()
    }

    private fun atualizarTile() {
        val tile = qsTile ?: return
        tile.label = "Higiene"
        tile.state = if (Store.estaRodando(this, CATEGORIA)) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        tile.updateTile()
    }

    companion object {
        const val CATEGORIA = "Higiene pessoal"
    }
}
