document.addEventListener('DOMContentLoaded', () => {
	const form = document.getElementById('contact-form');
	const photoInput = document.getElementById('contact-photo');
	const fileName = document.getElementById('file-name');
	const feedback = document.getElementById('report-feedback');

	if (photoInput) {
		photoInput.addEventListener('change', () => {
			const file = photoInput.files[0];
			if (file && file.size > 5 * 1024 * 1024) {
				fileName.textContent = 'The file is larger than 5MB.';
				photoInput.value = '';
				return;
			}
			fileName.textContent = file ? file.name : '';
		});
	}

	if (form) {
		form.addEventListener('submit', (event) => {
			event.preventDefault();
			feedback.textContent = 'No se ha enviado: falta configurar el canal de soporte del negocio. Puedes conservar el texto para enviarlo por el canal oficial.';
			form.reset();
			fileName.textContent = '';
		});
	}
});