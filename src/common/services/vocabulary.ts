import { backgroundVocabularyService } from '../background/services/vocabulary'
import { IVocabularyInternalService } from '../internal-services/vocabulary'

export const vocabularyService: IVocabularyInternalService = backgroundVocabularyService
