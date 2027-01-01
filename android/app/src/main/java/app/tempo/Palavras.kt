package app.tempo

import java.text.Normalizer

// Reconhece a categoria a partir do que foi falado. Palavras sem acento e em minúsculas.
object Palavras {
    private val palavrasChave: Map<String, List<String>> = mapOf(
        "Cuidados com a casa" to listOf("louca", "casa", "roupa", "limpar", "limpei", "arrumar", "cozinha", "lixo", "chao", "faxina"),
        "Higiene pessoal" to listOf("banho", "escovar", "escovei", "dente", "higiene", "banheiro"),
        "Exercício físico" to listOf("exercicio", "academia", "corrida", "treino", "caminhada", "pilates"),
        "Instrumento" to listOf("violao", "guitarra", "estudo", "piano", "instrumento", "estudei", "ensaio"),
        "Sono" to listOf("dormir", "sono", "cochilo", "cochilei"),
        "Alimentação" to listOf("comer", "almoco", "jantar", "cafe", "lanche", "comi"),
        "Concurso" to listOf("concurso", "prova", "bibliografia", "leitura", "edital"),
        "12tons" to listOf("12tons", "sortom", "mustimer")
    )

    // Devolve o nome da categoria que combina com o texto, ou null.
    fun achar(texto: String, categorias: List<String>): String? {
        val t = semAcento(texto)
        // 1º: o próprio nome da categoria foi dito.
        for (cat in categorias) {
            if (t.contains(semAcento(cat))) return cat
        }
        // 2º: alguma palavra-chave.
        for ((cat, palavras) in palavrasChave) {
            if (cat in categorias && palavras.any { t.contains(it) }) return cat
        }
        return null
    }

    private fun semAcento(s: String): String =
        Normalizer.normalize(s.lowercase(), Normalizer.Form.NFD).replace(Regex("\\p{M}"), "")
}
