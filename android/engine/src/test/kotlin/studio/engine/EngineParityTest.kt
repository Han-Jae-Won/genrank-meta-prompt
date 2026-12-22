package studio.engine

import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class EngineParityTest {
    private val repoRoot = File(System.getProperty("repoRoot"))
    private val templatesDir = File(repoRoot, "templates")
    private val examplesDir = File(repoRoot, "examples/defaults")

    private val engine = SuiteEngine { path ->
        val f = File(templatesDir, path)
        if (f.isFile) f.readText(Charsets.UTF_8) else null
    }

    @Test
    fun matchesTypeScriptAndPythonForAll45Prompts() {
        var checked = 0
        for (pack in engine.catalog.packs) {
            val mf = engine.manifest(pack.id)
            for (step in mf.allSteps) {
                val expectedFile = File(examplesDir, "${pack.id}/${step.id}.md")
                assertTrue(expectedFile.isFile, "Missing baseline: ${expectedFile.path}")
                val expected = expectedFile.readText(Charsets.UTF_8)
                val actual = engine.render(pack.id, step.id)
                assertEquals(expected, actual, "Mismatch in ${pack.id}/${step.id}")
                checked++
            }
        }
        assertEquals(45, checked)
    }

    @Test
    fun splitsTracksShotsOptionsAndSearchesHelp() {
        val sample = """
            ```
            ### TRACK 1 — 테마곡
            Style: synth-pop
            NOTE: 메모
            ```
            ### SHOT 1 — 오프닝
            Shot: close-up
            Avoid: morphing
            EDIT: 자막
        """.trimIndent()
        val blocks = BlockSplitter.split(sample)
        assertEquals(listOf("TRACK", "SHOT"), blocks.map { it.kind })
        assertFalse("NOTE:" in blocks[0].cleanPrompt)
        assertFalse("EDIT:" in blocks[1].cleanPrompt)

        val hits = IntelligenceCoach.searchHelp(engine.helpKb, "Suno 발음")
        assertTrue(hits.isNotEmpty())
        assertEquals("suno_tips", hits.first().id)

        val session = UnifiedSession.createDefault(engine)
        assertEquals(session, UnifiedSession.fromJson(session.toJson(), engine))
    }
}
