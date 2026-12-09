import json
import pytest

from bhajan_worker.providers.acestep import AceStepError, parse_query_result


def item(status, result=None):
    return {"data": [{"task_id": "t", "status": status, "result": json.dumps(result) if result is not None else ""}], "code": 200}


def test_running_done_failed_and_empty():
    assert parse_query_result({"data": []}) == ("running", "")
    assert parse_query_result(item(0)) == ("running", "")
    assert parse_query_result(item(2)) == ("failed", "")
    assert parse_query_result(item(1, [{"file": "/v1/audio?path=%2Ftmp%2Fa.wav", "metas": {"bpm": 90}}])) == ("done", "/v1/audio?path=%2Ftmp%2Fa.wav")


def test_done_without_a_file_or_with_garbage_is_an_error_not_success():
    with pytest.raises(AceStepError):
        parse_query_result(item(1, [{"metas": {}}]))
    with pytest.raises(AceStepError):
        parse_query_result({"data": [{"status": 1, "result": "not json"}]})
