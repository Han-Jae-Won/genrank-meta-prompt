package studio.engine

import kotlinx.serialization.json.Json

fun interface SuiteSource {
    /** templates/ 기준 경로의 텍스트를 반환하고 파일이 없으면 null을 반환합니다. */
    fun readOrNull(path: String): String?
}

class RenderError(message: String) : IllegalArgumentException(message)

class SuiteEngine(private val source: SuiteSource) {
    private val json = Json { ignoreUnknownKeys = true }

    val catalog: PacksCatalog = json.decodeFromString(
        PacksCatalog.serializer(),
        requireFile("packs.json"),
    )

    val helpKb: HelpKnowledgeBase = json.decodeFromString(
        HelpKnowledgeBase.serializer(),
        requireFile("help_kb.json"),
    )

    val manifests: Map<String, Manifest> = catalog.packs.associate { pack ->
        pack.id to json.decodeFromString(
            Manifest.serializer(),
            requireFile("packs/${pack.id}/manifest.json"),
        )
    }

    fun packMeta(packId: String): PackMeta =
        catalog.packs.firstOrNull { it.id == packId }
            ?: throw RenderError("존재하지 않는 카테고리 팩입니다: $packId")

    fun manifest(packId: String): Manifest =
        manifests[packId] ?: throw RenderError("존재하지 않는 카테고리 팩입니다: $packId")

    fun render(
        packId: String,
        stepId: String,
        values: Map<String, String> = emptyMap(),
        inputs: Map<String, String> = emptyMap(),
    ): String {
        val mf = manifest(packId)
        val step = mf.allSteps.firstOrNull { it.id == stepId }
            ?: throw RenderError("없는 단계입니다: $stepId")
        val merged = mf.defaultValues() + values
        val variables = mf.variables.associateBy { it.id }
        val stepInputs = step.inputs.associateBy { it.id }

        fun replace(match: MatchResult, depth: Int): String {
            val kind = match.groupValues[1].removeSuffix(":")
            val key = match.groupValues[2]
            return when (kind) {
                "include" -> {
                    if (depth > 5) throw RenderError("include가 너무 깊게 중첩되었습니다.")
                    val included = readTemplate(packId, key).pyStrip()
                    PLACEHOLDER.replace(included) { replace(it, depth + 1) }
                }
                "input" -> {
                    val spec = stepInputs[key]
                        ?: throw RenderError("manifest에 정의되지 않은 입력입니다: $key")
                    val text = inputs[key].orEmpty().pyStrip()
                    when {
                        text.isNotEmpty() -> text
                        spec.optional -> spec.emptyPrompt ?: "(없음)"
                        else -> "[여기에 '${spec.label}' 내용을 붙여넣으세요]"
                    }
                }
                "" -> {
                    val variable = variables[key]
                        ?: throw RenderError("manifest에 정의되지 않은 변수입니다: $key")
                    resolveVariableText(variable, merged[key])
                }
                else -> throw RenderError("알 수 없는 자리표시자 종류입니다: $kind")
            }
        }

        val template = readTemplate(packId, step.file)
        return PLACEHOLDER.replace(template) { replace(it, 0) }.pyStrip() + "\n"
    }

    private fun resolveVariableText(variable: VariableSpec, value: String?): String = when (variable.type) {
        "select" -> variable.options.firstOrNull { it.value == value }?.prompt
            ?: throw RenderError("'${variable.id}'에 없는 옵션입니다: $value")
        "number" -> {
            val num = value?.trim()?.toIntOrNull()
                ?: throw RenderError("'${variable.id}' 값이 숫자가 아닙니다: $value")
            val lo = variable.min
            val hi = variable.max
            if ((lo != null && num < lo) || (hi != null && num > hi)) {
                throw RenderError("'${variable.id}' 값은 $lo~$hi 사이여야 합니다: $num")
            }
            num.toString()
        }
        else -> value.orEmpty().pyStrip().ifEmpty { variable.emptyPrompt }
    }

    private fun readTemplate(packId: String, relPath: String): String {
        val clean = relPath.replace('\\', '/').trimStart('/')
        source.readOrNull("packs/$packId/$clean")?.let { return it }
        if (clean.startsWith("shared/")) {
            source.readOrNull(clean)?.let { return it }
        }
        source.readOrNull("shared/$clean")?.let { return it }
        throw RenderError("템플릿 파일을 찾을 수 없습니다: $clean")
    }

    private fun requireFile(path: String): String =
        source.readOrNull(path) ?: throw RenderError("필수 파일을 찾을 수 없습니다: $path")

    companion object {
        val PLACEHOLDER = Regex("""\{\{\s*([a-zA-Z_]+:)?([^{}\s]+)\s*\}\}""")
    }
}

internal fun String.pyStrip(): String = trim { it.isWhitespace() }
