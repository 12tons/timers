package app.tempo

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.widget.Toast

// Ouve uma frase como "lavei a louça" e liga ou desliga a categoria correspondente.
class VoiceActivity : Activity() {

    private var reconhecedor: SpeechRecognizer? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            ouvir()
        } else {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 1)
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            ouvir()
        } else {
            mostrar("Permita o microfone para usar a voz.")
            finish()
        }
    }

    private fun ouvir() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            mostrar("Reconhecimento de voz indisponível neste aparelho.")
            finish()
            return
        }
        val r = SpeechRecognizer.createSpeechRecognizer(this)
        reconhecedor = r
        r.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onPartialResults(partialResults: Bundle?) {}
            override fun onEvent(eventType: Int, params: Bundle?) {}

            override fun onError(error: Int) {
                mostrar("Não ouvi bem. Tente de novo.")
                finish()
            }

            override fun onResults(results: Bundle?) {
                val texto = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: ""
                processar(texto)
            }
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR")
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Diga a categoria")
        }
        r.startListening(intent)
    }

    private fun processar(texto: String) {
        val cat = Palavras.achar(texto, Store.categorias(this))
        if (cat == null) {
            mostrar("Não reconheci: \"$texto\"")
        } else {
            val comecou = Store.alternar(this, cat)
            mostrar(if (comecou) "$cat: começou" else "$cat: parou")
        }
        finish()
    }

    private fun mostrar(texto: String) {
        Toast.makeText(this, texto, Toast.LENGTH_SHORT).show()
    }

    override fun onDestroy() {
        reconhecedor?.destroy()
        reconhecedor = null
        super.onDestroy()
    }
}
