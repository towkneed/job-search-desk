# Case study · Returning from a desktop file picker

**The requirement.** A job seeker needs to recover the exact résumé sent to an employer months later. A link to a working file can point to tomorrow’s revision. Uploading the document would also change who can access it.

Toney Biegalski specified the local storage requirement and the workflow, exercised the private application, and reported that **Link to Job Desk** could refresh the dashboard with no job selected and no saved link. Sol (OpenAI ChatGPT) contributed the implementation, diagnosis, tests and documentation. See [credits](../AUTHORS.md).

## What the report established

The visible failure was a return to the dashboard without a saved association. That observation alone could not establish which browser window received the return or whether the operating system reused an existing window. A design that relied on the original editor remaining open would be fragile under either condition.

## What changed

The desktop saves an independent copy. The dashboard can resolve the job from a return link even in a newly loaded page. The browser checks the request against local state before automatic saving. An unmatched return requires review. A copied code provides recovery if the browser loses the return altogether.

The server checks the previous document ID before updating. This matters when a delayed return arrives after someone has linked a newer résumé. The editor preserves unrelated work when only a document ID changed. A conflicting edit remains visible for review.

## Review it yourself

| Try this | Expected result | Evidence |
| --- | --- | --- |
| Deliver the same return twice | One revision change | [API tests](../web/tests/desk.test.ts) |
| Change the job, nonce or prior version | Automatic acceptance fails or the server rejects the stale replacement | [Return tests](../web/tests/test-local-files.mjs) |
| Edit notes while linking a document | An isolated link update preserves the draft | [Merge tests](../web/tests/test-local-files.mjs) |
| Replace an archived file’s bytes | Verification prevents a normal open | [Desktop tests](../desktop/test_documents.py) |
| Lose the returning tab | Recover the existing copy without selecting the file again | [Manual exercise](user-guide.md#3-link-the-exact-résumé) |

The private workflow informed this public implementation. Unit tests cannot establish how every browser profile, desktop handler, audio driver or meeting client behaves. Repeat the manual handoff in the target environment.

The engineering lesson is to make a return operation independently identifiable and safe to repeat. A fresh browser tab is a useful acceptance test for any workflow that crosses applications.
