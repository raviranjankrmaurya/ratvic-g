-- Update seeded public CMS catalog records to point directly to editorial photography assets.

UPDATE services SET image_path = '/assets/images/hero-operations-facility.webp' WHERE image_path = '/assets/images/ai-document-intelligence.webp';
UPDATE services SET image_path = '/assets/images/service-agents-photo.webp' WHERE image_path = '/assets/images/service-agents.webp';
UPDATE services SET image_path = '/assets/images/service-bpa-photo.webp' WHERE image_path = '/assets/images/service-bpa.webp';
UPDATE services SET image_path = '/assets/images/service-integration-photo.webp' WHERE image_path = '/assets/images/service-integration.webp';
UPDATE services SET image_path = '/assets/images/service-engineering-photo.webp' WHERE image_path = '/assets/images/service-engineering.webp';
UPDATE services SET image_path = '/assets/images/service-documents-photo.webp' WHERE image_path = '/assets/images/service-documents.webp';
UPDATE services SET image_path = '/assets/images/service-governance-photo.webp' WHERE image_path = '/assets/images/service-governance.webp';

UPDATE solutions SET image_path = '/assets/images/solution-reconciliation-photo.webp' WHERE image_path = '/assets/images/solution-reconciliation.webp';
UPDATE solutions SET image_path = '/assets/images/service-documents-photo.webp' WHERE image_path = '/assets/images/service-documents.webp';
UPDATE solutions SET image_path = '/assets/images/service-governance-photo.webp' WHERE image_path = '/assets/images/case-procurement.webp';
UPDATE solutions SET image_path = '/assets/images/service-bpa-photo.webp' WHERE image_path = '/assets/images/service-bpa.webp';
UPDATE solutions SET image_path = '/assets/images/industry-supply-chain-photo.webp' WHERE image_path = '/assets/images/solution-export.webp';

UPDATE industries SET image_path = '/assets/images/industry-manufacturing-photo.webp' WHERE image_path = '/assets/images/industry-manufacturing.webp';
UPDATE industries SET image_path = '/assets/images/industry-supply-chain-photo.webp' WHERE image_path = '/assets/images/industry-supply-chain.webp';
UPDATE industries SET image_path = '/assets/images/industry-financial-operations-photo.webp' WHERE image_path = '/assets/images/industry-financial-operations.webp';
UPDATE industries SET image_path = '/assets/images/industry-logistics-photo.webp' WHERE image_path = '/assets/images/industry-logistics.webp';
UPDATE industries SET image_path = '/assets/images/industry-professional-services-photo.webp' WHERE image_path = '/assets/images/industry-professional-services.webp';

UPDATE case_studies SET image_path = '/assets/images/solution-reconciliation-photo.webp' WHERE image_path = '/assets/images/case-reconciliation.webp';
UPDATE case_studies SET image_path = '/assets/images/industry-supply-chain-photo.webp' WHERE image_path = '/assets/images/case-export.webp';
UPDATE case_studies SET image_path = '/assets/images/service-governance-photo.webp' WHERE image_path = '/assets/images/case-procurement.webp';

UPDATE articles SET image_path = '/assets/images/service-engineering-photo.webp' WHERE image_path = '/assets/images/insight-architecture.webp';
UPDATE articles SET image_path = '/assets/images/service-governance-photo.webp' WHERE image_path = '/assets/images/insight-security.webp';
UPDATE articles SET image_path = '/assets/images/industry-manufacturing-photo.webp' WHERE image_path = '/assets/images/insight-operations.webp';
