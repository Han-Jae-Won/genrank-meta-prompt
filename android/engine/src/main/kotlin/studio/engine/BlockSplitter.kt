package studio.engine

data class SplitBlock(
    val kind: String,
    val number: Int,
    val title: String,
    val body: String,
) {
    /** 생성 도구에 붙여넣을 순수 본문 (EDIT: 및 NOTE: 메모 제외). */
    val cleanPrompt: String
        get() {
            val filtered = body.lines().filterNot {
                val up = it.trim().uppercase()
                up.startsWith("EDIT:") || up.startsWith("NOTE:")
            }.joinToString("\n").trim()
            return if (kind == "SHOT" || kind == "CLIP") {
                filtered
            } else {
                "### $title\n$filtered".trim()
            }
        }
}

object BlockSplitter {
    private val HEADER = Regex(
        """^\s*#{0,4}\s*\**\s*(SHOT|TRACK|OPTION|TASK|CLIP|PROMPT)\s*(\d+)\b.*$""",
        setOf(RegexOption.IGNORE_CASE, RegexOption.MULTILINE),
    )
    private val ANCHORS = listOf(
        "avoid:",
        "verify:",
        "검증:",
        "domain suggestions:",
        "competitor swap test:",
    )

    fun split(text: String): List<SplitBlock> {
        val matches = HEADER.findAll(text).toList()
        return matches.mapIndexed { i, m ->
            val end = if (i + 1 < matches.size) matches[i + 1].range.first else text.length
            val chunk = text.substring(m.range.last + 1, end)
            var body = chunk.lines().filterNot { it.trim().startsWith("```") }.joinToString("\n").trim()
            if (i == matches.lastIndex) body = cutTrailer(body)
            val title = m.value.trim().trimStart('#', '*', ' ').trimEnd('*', ' ')
            SplitBlock(
                kind = m.groupValues[1].uppercase(),
                number = m.groupValues[2].toInt(),
                title = title,
                body = body,
            )
        }
    }

    private fun cutTrailer(body: String): String {
        val lines = body.lines()
        var anchorIdx = -1
        for ((idx, line) in lines.withIndex()) {
            val low = line.trim().lowercase()
            if (ANCHORS.any { low.startsWith(it) } || low.startsWith("edit:") || low.startsWith("note:")) {
                anchorIdx = idx
            }
        }
        if (anchorIdx < 0) return body

        val keep = lines.subList(0, anchorIdx + 1).toMutableList()
        for (extra in lines.drop(anchorIdx + 1)) {
            val trimmed = extra.trim()
            val up = trimmed.uppercase()
            when {
                up.startsWith("EDIT:") || up.startsWith("NOTE:") -> keep += extra
                trimmed.startsWith("-") && keep.size == anchorIdx + 1 -> keep += extra
                trimmed.isNotEmpty() -> break
            }
        }
        return keep.joinToString("\n").trim()
    }
}
