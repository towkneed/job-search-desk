# Engineering decisions

Record proposed departures from the pinned [standards](../../CONTRIBUTING.md) here. Include the rule, replacement behavior, reason, effect on security, quality and maintenance, who approved the change and when, and a condition for re-evaluation. Treat pending proposals as unapproved.

## Dependency selection for optional hardware

The local dashboard has a lockfile. Python application dependencies have direct version pins. The optional GPU installer selects CUDA 12 components and cuDNN 9 builds compatible with the available platform. System packages and model downloads also depend on upstream releases. Consequently two speech installations can differ. CPU mode is the reference setup. See [dependency notes](../dependencies.md) for the evidence to retain before upgrading. Review this choice when changing drivers, model families or the supported Ubuntu release. This is a compatibility consideration under the pinning guidance. No exception to review or testing is implied.
