"""
Vector storage and semantic search engine for Megan Digital Memory.
Stores screenshot metadata and OCR text embeddings in ChromaDB per-user,
with a lightweight built-in fallback store when ML dependencies are not yet installed.
"""

import json
import re
from pathlib import Path
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta

from core import logger


class VectorMemoryStore:
    """Manages semantic vector indexing and similarity retrieval for Digital Memory."""

    def __init__(self, persist_dir: Path, collection_name: str = "screen_memories"):
        self.persist_dir = persist_dir
        self.collection_name = collection_name
        self.persist_dir.mkdir(parents=True, exist_ok=True)

        self._has_chroma = False
        self._has_transformer = False
        self.collection = None
        self.embed_model = None

        # Fallback local store files
        self._fallback_file = self.persist_dir / "memories.json"
        self._fallback_memories: List[Dict[str, Any]] = self._load_fallback()

        self._init_backends()

    def _init_backends(self):
        """Attempt to load ChromaDB and SentenceTransformers with safe fallback."""
        try:
            import chromadb

            client = chromadb.PersistentClient(path=str(self.persist_dir))
            self.collection = client.get_or_create_collection(name=self.collection_name)
            self._has_chroma = True
            logger.info(f"ChromaDB persistent store initialized at {self.persist_dir}")
        except Exception as e:
            logger.debug(f"ChromaDB not initialized: {e}. Using lightweight fallback store.")
            self._has_chroma = False

        try:
            from sentence_transformers import SentenceTransformer

            self.embed_model = SentenceTransformer("all-MiniLM-L6-v2")
            self._has_transformer = True
            logger.info("SentenceTransformer embedding model loaded.")
        except Exception as e:
            logger.debug(f"SentenceTransformer not loaded: {e}. Using keyword semantic search.")
            self._has_transformer = False

    def _load_fallback(self) -> List[Dict[str, Any]]:
        if self._fallback_file.exists():
            try:
                with open(self._fallback_file, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception:
                return []
        return []

    def _save_fallback(self):
        try:
            with open(self._fallback_file, "w", encoding="utf-8") as f:
                json.dump(self._fallback_memories, f, indent=2)
        except Exception as e:
            logger.error(f"Error saving fallback memories: {e}")

    def add_memory(
        self,
        memory_id: str,
        text: str,
        metadata: Dict[str, Any],
    ) -> bool:
        """Add an indexed memory record with text and metadata."""
        clean_meta = {}
        for k, v in metadata.items():
            if isinstance(v, (str, int, float, bool)):
                clean_meta[k] = v
            else:
                clean_meta[k] = str(v)

        if self._has_chroma:
            try:
                embeddings = None
                if self._has_transformer and text.strip():
                    embeddings = [self.embed_model.encode(text).tolist()]

                kwargs = {
                    "ids": [memory_id],
                    "metadatas": [clean_meta],
                    "documents": [text if text.strip() else "[Visual Snapshot]"],
                }
                if embeddings:
                    kwargs["embeddings"] = embeddings

                self.collection.upsert(**kwargs)
            except Exception as e:
                logger.error(f"Failed to upsert to ChromaDB: {e}")

        entry = {
            "id": memory_id,
            "text": text,
            "metadata": clean_meta,
            "timestamp": clean_meta.get("timestamp", datetime.now().isoformat()),
        }
        self._fallback_memories = [m for m in self._fallback_memories if m["id"] != memory_id]
        self._fallback_memories.append(entry)
        self._save_fallback()

        return True

    def search(self, query: str, top_k: int = 5) -> List[Dict[str, Any]]:
        """
        Semantic similarity search across memories.
        Returns sorted list of matches: [{"id", "text", "metadata", "score"}].
        """
        query_clean = query.strip()
        if not query_clean:
            return []

        if self._has_chroma:
            try:
                kwargs = {
                    "n_results": min(top_k, max(1, self.count())),
                }
                if self._has_transformer:
                    q_embed = self.embed_model.encode(query_clean).tolist()
                    kwargs["query_embeddings"] = [q_embed]
                else:
                    kwargs["query_texts"] = [query_clean]

                results = self.collection.query(**kwargs)
                out = []
                if results and "ids" in results and results["ids"]:
                    for i in range(len(results["ids"][0])):
                        mid = results["ids"][0][i]
                        doc = results["documents"][0][i] if "documents" in results else ""
                        meta = results["metadatas"][0][i] if "metadatas" in results else {}
                        dist = results["distances"][0][i] if "distances" in results and results["distances"] else 0.0
                        score = round(max(0.0, 1.0 - (dist / 2.0)), 4)

                        out.append({
                            "id": mid,
                            "text": doc,
                            "metadata": meta,
                            "score": score,
                        })
                return out
            except Exception as e:
                logger.debug(f"ChromaDB query error, falling back: {e}")

        tokens = set(re.findall(r"\w+", query_clean.lower()))
        scored = []
        for m in self._fallback_memories:
            doc_lower = (m.get("text", "") + " " + m.get("metadata", {}).get("window_title", "")).lower()
            doc_tokens = set(re.findall(r"\w+", doc_lower))
            overlap = len(tokens.intersection(doc_tokens))
            if overlap > 0 or query_clean.lower() in doc_lower:
                score = (overlap / max(1, len(tokens))) * 0.9
                if query_clean.lower() in doc_lower:
                    score += 0.1
                scored.append({
                    "id": m["id"],
                    "text": m.get("text", ""),
                    "metadata": m.get("metadata", {}),
                    "score": round(min(1.0, score), 4),
                })

        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[:top_k]

    @staticmethod
    def _resolve_existing_screenshot(
        m: Dict[str, Any],
        screenshots_dir: Optional[Path] = None,
    ) -> Optional[Path]:
        """Return existing screenshot file path if present on disk, else None."""
        meta = m.get("metadata", {})
        shot_path = meta.get("screenshot_path", "")
        shot_file = Path(shot_path).name if shot_path else f"{m['id']}.jpg"

        if screenshots_dir is not None:
            candidate = screenshots_dir / shot_file
            if candidate.exists():
                return candidate

        if shot_path:
            p = Path(shot_path)
            if p.exists():
                return p
        return None

    def get_timeline(
        self,
        limit: int = 500,
        order: str = "asc",
        app_filter: Optional[str] = None,
        query: Optional[str] = None,
        date_filter: Optional[str] = None,
        screenshots_dir: Optional[Path] = None,
    ) -> List[Dict[str, Any]]:
        """
        Retrieve chronological timeline of memories for visual scrubber.
        Supports filtering by day (YYYY-MM-DD), app name, query text, and sort order.
        """
        items = list(self._fallback_memories)

        # Skip records whose JPEG no longer exists on disk so dead frames do not clutter scrubbing
        if screenshots_dir is not None:
            items = [m for m in items if self._resolve_existing_screenshot(m, screenshots_dir) is not None]

        if date_filter and date_filter.strip():
            day_clean = date_filter.strip()
            items = [
                m for m in items
                if str(m.get("timestamp") or m.get("metadata", {}).get("timestamp", "")).startswith(day_clean)
            ]

        if query and query.strip():
            q_clean = query.strip().lower()
            items = [
                m for m in items
                if q_clean in m.get("text", "").lower()
                or q_clean in m.get("metadata", {}).get("window_title", "").lower()
                or q_clean in m.get("metadata", {}).get("process_name", "").lower()
            ]

        if app_filter and app_filter.strip():
            af = app_filter.strip().lower()
            items = [
                m for m in items
                if af in m.get("metadata", {}).get("process_name", "").lower()
                or af in m.get("metadata", {}).get("window_title", "").lower()
            ]

        def parse_ts(m):
            ts = m.get("timestamp") or m.get("metadata", {}).get("timestamp", "")
            return str(ts)

        items.sort(key=parse_ts, reverse=(order.lower() == "desc"))

        out = []
        for m in items[:limit]:
            meta = m.get("metadata", {})
            shot_path = meta.get("screenshot_path", "")
            shot_file = Path(shot_path).name if shot_path else f"{m['id']}.jpg"
            out.append({
                "id": m["id"],
                "timestamp": m.get("timestamp") or meta.get("timestamp", ""),
                "text": m.get("text", ""),
                "window_title": meta.get("window_title", "Unknown"),
                "process_name": meta.get("process_name", "unknown"),
                "diff_percent": meta.get("diff_percent", 0.0),
                "word_count": meta.get("word_count", 0),
                "screenshot_filename": shot_file,
                "screenshot_url": f"/api/memory/screenshot/{shot_file}",
                "metadata": meta,
            })
        return out

    def get_available_days(self, screenshots_dir: Optional[Path] = None) -> List[Dict[str, Any]]:
        """Return unique YYYY-MM-DD dates with frame counts, sorted newest first."""
        counts: Dict[str, int] = {}
        for m in self._fallback_memories:
            if screenshots_dir is not None and self._resolve_existing_screenshot(m, screenshots_dir) is None:
                continue
            ts = str(m.get("timestamp") or m.get("metadata", {}).get("timestamp", ""))
            if len(ts) >= 10 and ts[4] == "-" and ts[7] == "-":
                day = ts[:10]
                counts[day] = counts.get(day, 0) + 1

        return [
            {"date": day, "count": counts[day]}
            for day in sorted(counts.keys(), reverse=True)
        ]

    def total_words(self) -> int:
        """Total extracted words accumulated across persisted frames."""
        return sum(int(m.get("metadata", {}).get("word_count", 0) or 0) for m in self._fallback_memories)

    def count(self) -> int:
        """Total number of indexed memories."""
        if self._has_chroma:
            try:
                return self.collection.count()
            except Exception:
                pass
        return len(self._fallback_memories)

    def prune_older_than(self, days: int) -> int:
        """Remove memory records and file references older than X days."""
        cutoff = datetime.now() - timedelta(days=days)
        removed_count = 0
        retained = []

        for m in self._fallback_memories:
            ts_str = m.get("timestamp") or m.get("metadata", {}).get("timestamp", "")
            try:
                ts = datetime.fromisoformat(ts_str)
                if ts < cutoff:
                    removed_count += 1
                    shot_path = m.get("metadata", {}).get("screenshot_path")
                    if shot_path:
                        p = Path(shot_path)
                        if p.exists():
                            p.unlink(missing_ok=True)
                    continue
            except Exception:
                pass
            retained.append(m)

        self._fallback_memories = retained
        self._save_fallback()
        return removed_count
