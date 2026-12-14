package in.ratvic;

import static org.mockito.Mockito.*;

import in.ratvic.repository.DocumentRepository;
import in.ratvic.service.DocumentStorageReconciliationService;
import in.ratvic.service.NeonObjectStorageService;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class DocumentStorageReconciliationServiceTest {

    @Test
    void deletesOnlyAgedObjectsWithoutCommittedDocumentRows() {
        NeonObjectStorageService storage = mock(NeonObjectStorageService.class);
        DocumentRepository documents = mock(DocumentRepository.class);
        when(storage.isEnabled()).thenReturn(true);
        when(storage.listDocumentObjectsOlderThan(any())).thenReturn(List.of(
                new NeonObjectStorageService.StoredObjectCandidate(
                        "org/11111111-1111-1111-1111-111111111111/files/old.pdf", Instant.now().minusSeconds(90000)),
                new NeonObjectStorageService.StoredObjectCandidate(
                        "org/22222222-2222-2222-2222-222222222222/files/committed.pdf", Instant.now().minusSeconds(90000))));
        when(documents.existsByStorageKeyAndStorageProvider(
                "org/11111111-1111-1111-1111-111111111111/files/old.pdf", "NEON_OBJECT_STORAGE")).thenReturn(false);
        when(documents.existsByStorageKeyAndStorageProvider(
                "org/22222222-2222-2222-2222-222222222222/files/committed.pdf", "NEON_OBJECT_STORAGE")).thenReturn(true);

        DocumentStorageReconciliationService service =
                new DocumentStorageReconciliationService(storage, documents, true, 24);
        service.reconcileOrphanObjects();

        verify(storage).delete("org/11111111-1111-1111-1111-111111111111/files/old.pdf");
        verify(storage, never()).delete("org/22222222-2222-2222-2222-222222222222/files/committed.pdf");
        verifyNoMoreInteractions(storage);
    }

    @Test
    void doesNothingWhenCleanupIsDisabled() {
        NeonObjectStorageService storage = mock(NeonObjectStorageService.class);
        DocumentRepository documents = mock(DocumentRepository.class);
        DocumentStorageReconciliationService service =
                new DocumentStorageReconciliationService(storage, documents, false, 24);
        service.reconcileOrphanObjects();
        verifyNoInteractions(storage, documents);
    }
}
