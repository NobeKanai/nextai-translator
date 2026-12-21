import { backgroundActionService } from '../background/services/action'
import { IActionInternalService } from '../internal-services/action'

export const actionService: IActionInternalService = backgroundActionService
