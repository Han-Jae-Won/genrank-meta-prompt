package studio.engine

data class CoachDiagnosis(
    val readinessScore: Int,
    val nextActionTitle: String,
    val nextActionDetail: String,
    val playbooks: List<ToolPlaybook>,
    val tips: List<String>,
)

object IntelligenceCoach {
    private val PRIMARY_KEYS = listOf(
        "topic",
        "idea",
        "song_info",
        "theme",
        "brand_context",
        "concept_desc",
    )

    fun findPrimaryTextVarId(manifest: Manifest): String? {
        val ids = manifest.variables.map { it.id }.toSet()
        for (key in PRIMARY_KEYS) {
            if (key in ids) return key
        }
        return manifest.variables.firstOrNull { it.type == "text" }?.id
    }

    fun diagnose(
        packMeta: PackMeta,
        manifest: Manifest,
        step: StepSpec,
        values: Map<String, String>,
        inputs: Map<String, String>,
        helpKb: HelpKnowledgeBase,
        easyMode: Boolean = true,
    ): CoachDiagnosis {
        val primaryKey = findPrimaryTextVarId(manifest)
        val ideaFilled = if (primaryKey != null) !values[primaryKey].isNullOrBlank() else true
        val missing = step.inputs.filter { !it.optional && inputs[it.id].isNullOrBlank() }

        var score = 65 + (if (ideaFilled) 20 else 0) + (if (missing.isEmpty()) 15 else -minOf(35, missing.size * 25))
        score = score.coerceIn(25, 100)

        val (nextTitle, nextDetail) = when {
            missing.isNotEmpty() ->
                "먼저 '${missing[0].label}' 칸에 이전 단계 답변을 붙여넣으세요." to
                    "입력 없이 한 번에 뽑으려면 맨 앞 [원샷] 탭을 선택하세요."
            !ideaFilled && easyMode ->
                "위쪽 [예시 프리셋]을 누르거나 주제를 한 줄 적어 보세요!" to
                    "비워 두고 바로 [복사] 또는 [공유]를 눌러도 AI가 추천 주제로 완성합니다."
            else ->
                "지금 [복사] 또는 [공유]를 눌러 Claude/ChatGPT 앱으로 보내세요!" to
                    packMeta.pasteGuide
        }

        val playbooks = mutableListOf<ToolPlaybook>()
        val seen = mutableSetOf<String>()
        for (tk in listOf("music_tool", "video_tool", "ai_tool")) {
            val sel = values[tk] ?: continue
            val keys = if (sel == "both") listOf("suno", "udio") else listOf(sel)
            for (k in keys) {
                val pb = helpKb.toolPlaybooks[k]
                if (pb != null && seen.add(k)) playbooks += pb
            }
        }

        val tips = mutableListOf<String>()
        if (!ideaFilled) {
            tips += "주제 칸에 '누가 어떤 상황에서 겪는 일인지' 한 줄만 적으면 결과물이 훨씬 생생해집니다."
        } else {
            tips += "입력하신 주제와 식상한 AI 추상어 배제 규칙이 프롬프트에 자동 적용되었습니다."
        }
        when (packMeta.id) {
            "shortform", "music_video" ->
                tips += "영문 Character DNA가 모든 컷에 고정되며, 한글 자막은 EDIT 메모로 분리됩니다."
            "music" ->
                tips += "Suno Custom 모드에서 Lyrics 칸과 Style 칸에 각각 나누어 붙여넣으세요."
            "slogan", "naming" ->
                tips += "마음에 드는 이름/카피가 나오면 [주제 전체 공유]로 음악·숏폼 제작까지 이어 가세요."
        }

        return CoachDiagnosis(
            readinessScore = score,
            nextActionTitle = nextTitle,
            nextActionDetail = nextDetail,
            playbooks = playbooks,
            tips = tips,
        )
    }

    fun searchHelp(helpKb: HelpKnowledgeBase, query: String): List<HelpFaqItem> {
        val q = query.trim().lowercase()
        if (q.isEmpty()) return helpKb.faq
        val tokens = q.split(Regex("\\s+")).filter { it.isNotEmpty() }

        return helpKb.faq.mapNotNull { item ->
            val title = item.title.lowercase()
            val ans = item.answer.lowercase()
            val kws = item.keywords.map { it.lowercase() }
            var score = 0
            for (tok in tokens) {
                if (kws.any { tok in it || it in tok }) score += 5
                if (tok in title) score += 4
                if (tok in ans) score += 2
            }
            if (score > 0) score to item else null
        }.sortedByDescending { it.first }.map { it.second }
    }
}
