import { BASE_URL } from '../store/slices/apiSlice';

export const openAdminSellerDocument = async (sellerId, docType, token) => {
  if (!sellerId || !docType || !token) {
    throw new Error('Missing authorization to open document');
  }

  const response = await fetch(
    `${BASE_URL}/api/admin/sellers/${encodeURIComponent(sellerId)}/documents/${encodeURIComponent(docType)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    let message = 'Failed to open document';
    try {
      const errData = await response.json();
      if (errData?.message) message = errData.message;
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  window.open(objectUrl, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000);
};
